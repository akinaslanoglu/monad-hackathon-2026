// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Proof-of-Vibe
/// @notice Mekân nabız haritası (vibe pin + bahşiş) ve konum bazlı mikro-görevler (geo-bounty).
/// @dev Konumlar 1e6 ile ölçeklenmiş int32 (ör. 41.015137 -> 41015137).
///      Mekân QR'ı bir private key taşır; çözücünün uygulaması bununla
///      (kontrat, chainId, bountyId, çözücü) mesajını imzalar ve mekânda bulunduğunu kanıtlar.
contract ProofOfVibe is ReentrancyGuard {
    uint256 public constant BPS = 10_000;
    uint8 public constant MAX_SOLVERS = 10;

    /// @notice Kanıt gönderildikten sonra görev verenin reddetme süresi; dolunca ödeme otomatik alınabilir.
    uint64 public immutable challengeWindow;

    // ───────────────────────── Tipler ─────────────────────────

    struct Venue {
        address owner;
        address signer; // QR'daki anahtarın adresi
        int32 lat;
        int32 lng;
        string name;
    }

    struct Pin {
        address author;
        uint32 venueId; // 0 = mekâna bağlı değil
        int32 lat;
        int32 lng;
        uint32 tags; // bitmask: 1=priz, 2=kalabalık, 4=sessiz, 8=wifi iyi, 16=kahve efsane ...
        uint32 confirmations;
        uint64 createdAt;
        uint256 tipTotal;
        string venueName;
        string note;
    }

    enum Status {
        Pending,
        Approved,
        Rejected
    }

    struct Bounty {
        address creator;
        uint32 venueId; // 0 = QR check-in gerekmez
        int32 lat;
        int32 lng;
        uint64 expiresAt;
        uint16 upfrontBps; // kanıt gelince hemen ödenen pay
        uint8 maxSolvers; // kaç kişi onaylayabilir; ödül eşit bölünür
        uint8 submissionCount;
        bool refunded;
        uint256 reward;
        string description;
    }

    struct Submission {
        address solver;
        uint64 submittedAt;
        Status status;
        string proofURI; // fotoğraf linki / IPFS CID / metin
    }

    struct Reputation {
        uint256 tipsReceived;
        uint32 approved;
        uint32 rejected;
    }

    // ───────────────────────── Durum ─────────────────────────

    Venue[] internal _venues; // index 0 boş (venueId 0 = yok)
    Pin[] internal _pins;
    Bounty[] internal _bounties;
    mapping(uint256 => Submission[]) internal _submissions;

    mapping(uint256 => mapping(address => bool)) public hasConfirmed; // pinId => kullanıcı
    mapping(uint256 => mapping(address => bool)) public hasSubmitted; // bountyId => çözücü
    mapping(address => Reputation) public reputation;

    // ───────────────────────── Event'ler ─────────────────────────

    event VenueRegistered(uint256 indexed venueId, address indexed owner, address signer, string name);
    event PinCreated(uint256 indexed pinId, address indexed author, uint256 indexed venueId, uint32 tags);
    event PinConfirmed(uint256 indexed pinId, address indexed by);
    event Tipped(uint256 indexed pinId, address indexed from, address indexed to, uint256 amount);
    event BountyCreated(uint256 indexed bountyId, address indexed creator, uint256 reward, uint8 maxSolvers);
    event ProofSubmitted(uint256 indexed bountyId, uint256 indexed index, address indexed solver, uint256 upfrontPaid);
    event SubmissionApproved(uint256 indexed bountyId, uint256 indexed index, address indexed solver, uint256 paid, bool auto_);
    event SubmissionRejected(uint256 indexed bountyId, uint256 indexed index, address indexed solver, uint256 refunded);
    event BountyRefunded(uint256 indexed bountyId, uint256 amount);

    // ───────────────────────── Hatalar ─────────────────────────

    error InvalidInput();
    error NotFound();
    error NotCreator();
    error BountyClosed();
    error AlreadyDone();
    error BadVenueSignature();
    error WindowOpen();
    error WindowClosed();
    error TransferFailed();

    constructor(uint64 challengeWindow_) {
        challengeWindow = challengeWindow_;
        _venues.push(); // id 0 rezerve
    }

    // ───────────────────────── Mekânlar ─────────────────────────

    function registerVenue(string calldata name, int32 lat, int32 lng, address signer) external returns (uint256 id) {
        if (signer == address(0) || bytes(name).length == 0) revert InvalidInput();
        id = _venues.length;
        _venues.push(Venue({owner: msg.sender, signer: signer, lat: lat, lng: lng, name: name}));
        emit VenueRegistered(id, msg.sender, signer, name);
    }

    // ───────────────────────── Vibe pin'leri ─────────────────────────

    function createPin(uint32 venueId, int32 lat, int32 lng, uint32 tags, string calldata venueName, string calldata note)
        external
        returns (uint256 id)
    {
        if (venueId >= _venues.length) revert NotFound();
        id = _pins.length;
        _pins.push(
            Pin({
                author: msg.sender,
                venueId: venueId,
                lat: lat,
                lng: lng,
                tags: tags,
                confirmations: 0,
                createdAt: uint64(block.timestamp),
                tipTotal: 0,
                venueName: venueName,
                note: note
            })
        );
        emit PinCreated(id, msg.sender, venueId, tags);
    }

    /// @notice "Hâlâ doğru" onayı: pin'in güvenilirliğini artırır.
    function confirmPin(uint256 pinId) external {
        if (pinId >= _pins.length) revert NotFound();
        if (hasConfirmed[pinId][msg.sender] || _pins[pinId].author == msg.sender) revert AlreadyDone();
        hasConfirmed[pinId][msg.sender] = true;
        _pins[pinId].confirmations++;
        emit PinConfirmed(pinId, msg.sender);
    }

    function tip(uint256 pinId) external payable nonReentrant {
        if (pinId >= _pins.length) revert NotFound();
        if (msg.value == 0) revert InvalidInput();
        Pin storage p = _pins[pinId];
        p.tipTotal += msg.value;
        reputation[p.author].tipsReceived += msg.value;
        _send(p.author, msg.value);
        emit Tipped(pinId, msg.sender, p.author, msg.value);
    }

    // ───────────────────────── Geo-bounty ─────────────────────────

    function createBounty(
        uint32 venueId,
        int32 lat,
        int32 lng,
        string calldata description,
        uint8 maxSolvers,
        uint16 upfrontBps,
        uint64 duration
    ) external payable returns (uint256 id) {
        if (venueId >= _venues.length) revert NotFound();
        if (msg.value == 0 || maxSolvers == 0 || maxSolvers > MAX_SOLVERS || upfrontBps > BPS || duration == 0) {
            revert InvalidInput();
        }
        id = _bounties.length;
        _bounties.push(
            Bounty({
                creator: msg.sender,
                venueId: venueId,
                lat: lat,
                lng: lng,
                expiresAt: uint64(block.timestamp) + duration,
                upfrontBps: upfrontBps,
                maxSolvers: maxSolvers,
                submissionCount: 0,
                refunded: false,
                reward: msg.value,
                description: description
            })
        );
        emit BountyCreated(id, msg.sender, msg.value, maxSolvers);
    }

    /// @param venueSig Mekân QR anahtarıyla imzalanmış check-in kanıtı (venueId 0 ise boş olabilir).
    function submitProof(uint256 bountyId, string calldata proofURI, bytes calldata venueSig) external nonReentrant {
        Bounty storage b = _bounty(bountyId);
        if (block.timestamp >= b.expiresAt || b.submissionCount >= b.maxSolvers) revert BountyClosed();
        if (msg.sender == b.creator || hasSubmitted[bountyId][msg.sender]) revert AlreadyDone();

        if (b.venueId != 0) {
            bytes32 digest = MessageHashUtils.toEthSignedMessageHash(checkInHash(bountyId, msg.sender));
            (address recovered, ECDSA.RecoverError err,) = ECDSA.tryRecover(digest, venueSig);
            if (err != ECDSA.RecoverError.NoError || recovered != _venues[b.venueId].signer) revert BadVenueSignature();
        }

        hasSubmitted[bountyId][msg.sender] = true;
        b.submissionCount++;
        uint256 index = _submissions[bountyId].length;
        _submissions[bountyId].push(
            Submission({solver: msg.sender, submittedAt: uint64(block.timestamp), status: Status.Pending, proofURI: proofURI})
        );

        uint256 upfront = (shareOf(bountyId) * b.upfrontBps) / BPS;
        if (upfront > 0) _send(msg.sender, upfront);
        emit ProofSubmitted(bountyId, index, msg.sender, upfront);
    }

    /// @notice Görev veren kanıtı onaylar; kalan pay çözücüye gider.
    function approve(uint256 bountyId, uint256 index) external nonReentrant {
        Bounty storage b = _bounty(bountyId);
        if (msg.sender != b.creator) revert NotCreator();
        _settle(bountyId, index, false);
    }

    /// @notice İtiraz süresi doldu ve görev veren reddetmediyse, kalan payı herkes tetikleyebilir.
    function claim(uint256 bountyId, uint256 index) external nonReentrant {
        _bounty(bountyId);
        Submission storage s = _submission(bountyId, index);
        if (block.timestamp < s.submittedAt + challengeWindow) revert WindowOpen();
        _settle(bountyId, index, true);
    }

    /// @notice Görev veren itiraz süresi içinde sahte kanıtı reddeder; kalan pay ona döner.
    function reject(uint256 bountyId, uint256 index) external nonReentrant {
        Bounty storage b = _bounty(bountyId);
        if (msg.sender != b.creator) revert NotCreator();
        Submission storage s = _submission(bountyId, index);
        if (s.status != Status.Pending) revert AlreadyDone();
        if (block.timestamp >= s.submittedAt + challengeWindow) revert WindowClosed();

        s.status = Status.Rejected;
        reputation[s.solver].rejected++;
        uint256 remainder = _remainderOf(bountyId);
        if (remainder > 0) _send(b.creator, remainder);
        emit SubmissionRejected(bountyId, index, s.solver, remainder);
    }

    /// @notice Süre dolunca kullanılmayan çözücü payları (ve bölme artığı) görev verene döner.
    function refundUnused(uint256 bountyId) external nonReentrant {
        Bounty storage b = _bounty(bountyId);
        if (block.timestamp < b.expiresAt) revert WindowOpen();
        if (b.refunded) revert AlreadyDone();
        b.refunded = true;
        uint256 share = shareOf(bountyId);
        uint256 amount = b.reward - share * b.submissionCount;
        if (amount > 0) _send(b.creator, amount);
        emit BountyRefunded(bountyId, amount);
    }

    // ───────────────────────── Görünümler ─────────────────────────

    /// @notice Mekân QR anahtarının imzalaması gereken hash (eth_sign / personal_sign ile).
    function checkInHash(uint256 bountyId, address solver) public view returns (bytes32) {
        return keccak256(abi.encodePacked(address(this), block.chainid, bountyId, solver));
    }

    function shareOf(uint256 bountyId) public view returns (uint256) {
        Bounty storage b = _bounty(bountyId);
        return b.reward / b.maxSolvers;
    }

    function venueCount() external view returns (uint256) {
        return _venues.length;
    }

    function pinCount() external view returns (uint256) {
        return _pins.length;
    }

    function bountyCount() external view returns (uint256) {
        return _bounties.length;
    }

    function getVenues() external view returns (Venue[] memory) {
        return _venues;
    }

    function getPins() external view returns (Pin[] memory) {
        return _pins;
    }

    function getBounties() external view returns (Bounty[] memory) {
        return _bounties;
    }

    function getSubmissions(uint256 bountyId) external view returns (Submission[] memory) {
        return _submissions[bountyId];
    }

    // ───────────────────────── İç ─────────────────────────

    function _settle(uint256 bountyId, uint256 index, bool auto_) internal {
        Submission storage s = _submission(bountyId, index);
        if (s.status != Status.Pending) revert AlreadyDone();
        s.status = Status.Approved;
        reputation[s.solver].approved++;
        uint256 remainder = _remainderOf(bountyId);
        if (remainder > 0) _send(s.solver, remainder);
        emit SubmissionApproved(bountyId, index, s.solver, remainder, auto_);
    }

    function _remainderOf(uint256 bountyId) internal view returns (uint256) {
        uint256 share = shareOf(bountyId);
        return share - (share * _bounties[bountyId].upfrontBps) / BPS;
    }

    function _bounty(uint256 bountyId) internal view returns (Bounty storage) {
        if (bountyId >= _bounties.length) revert NotFound();
        return _bounties[bountyId];
    }

    function _submission(uint256 bountyId, uint256 index) internal view returns (Submission storage) {
        if (index >= _submissions[bountyId].length) revert NotFound();
        return _submissions[bountyId][index];
    }

    function _send(address to, uint256 amount) internal {
        (bool ok,) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
