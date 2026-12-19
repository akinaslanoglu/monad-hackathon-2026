// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {ProofOfVibe} from "./ProofOfVibe.sol";

contract ProofOfVibeTest is Test {
    ProofOfVibe pov;

    uint64 constant WINDOW = 30 minutes;
    address creator = makeAddr("creator");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    uint256 venueKey = 0xC0FFEE;
    uint32 venueId;

    function setUp() public {
        pov = new ProofOfVibe(WINDOW);
        venueId = uint32(pov.registerVenue("Hackathon Cafe", 41015137, 28979530, vm.addr(venueKey)));
        vm.deal(creator, 10 ether);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function _venueSig(uint256 bountyId, address solver) internal view returns (bytes memory) {
        // Yerel hesap: pov.checkInHash'i çağırmak bekleyen vm.prank'i tüketirdi.
        bytes32 raw = keccak256(abi.encodePacked(address(pov), block.chainid, bountyId, solver));
        bytes32 digest = MessageHashUtils.toEthSignedMessageHash(raw);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(venueKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function _bounty(uint8 solvers) internal returns (uint256) {
        vm.prank(creator);
        // 1 ether, %30 peşin, 1 saat
        return pov.createBounty{value: 1 ether}(venueId, 41015137, 28979530, "Bos priz var mi?", solvers, 3000, 1 hours);
    }

    // ── Pin + bahşiş ──

    function test_TipGoesToAuthor() public {
        vm.prank(alice);
        uint256 pinId = pov.createPin(venueId, 1, 2, 1 | 16, "Hackathon Cafe", "Priz var, kahve efsane");

        uint256 before = alice.balance;
        vm.prank(bob);
        pov.tip{value: 0.01 ether}(pinId);

        assertEq(alice.balance - before, 0.01 ether);
        (uint256 tips,,) = pov.reputation(alice);
        assertEq(tips, 0.01 ether);
        assertEq(pov.getPins()[pinId].tipTotal, 0.01 ether);
    }

    function test_ConfirmPinOncePerUser() public {
        vm.prank(alice);
        uint256 pinId = pov.createPin(0, 1, 2, 1, "Cafe", "");
        vm.prank(bob);
        pov.confirmPin(pinId);
        assertEq(pov.getPins()[pinId].confirmations, 1);

        vm.prank(bob);
        vm.expectRevert(ProofOfVibe.AlreadyDone.selector);
        pov.confirmPin(pinId);

        vm.prank(alice);
        vm.expectRevert(ProofOfVibe.AlreadyDone.selector);
        pov.confirmPin(pinId);
    }

    // ── Bounty: bölünmüş ödeme ──

    function test_SplitPaymentApprove() public {
        uint256 id = _bounty(1);
        uint256 before = alice.balance;

        vm.prank(alice);
        pov.submitProof(id, "ipfs://foto", _venueSig(id, alice));
        assertEq(alice.balance - before, 0.3 ether, "upfront");

        vm.prank(creator);
        pov.approve(id, 0);
        assertEq(alice.balance - before, 1 ether, "full share");
        (, uint32 approved,) = pov.reputation(alice);
        assertEq(approved, 1);
    }

    function test_AutoClaimAfterWindow() public {
        uint256 id = _bounty(1);
        vm.prank(alice);
        pov.submitProof(id, "ipfs://foto", _venueSig(id, alice));

        vm.expectRevert(ProofOfVibe.WindowOpen.selector);
        pov.claim(id, 0);

        vm.warp(block.timestamp + WINDOW);
        uint256 before = alice.balance;
        vm.prank(carol); // herkes tetikleyebilir
        pov.claim(id, 0);
        assertEq(alice.balance - before, 0.7 ether);
    }

    function test_RejectRefundsRemainderToCreator() public {
        uint256 id = _bounty(1);
        vm.prank(alice);
        pov.submitProof(id, "sahte", _venueSig(id, alice));

        uint256 before = creator.balance;
        vm.prank(creator);
        pov.reject(id, 0);
        assertEq(creator.balance - before, 0.7 ether);
        (,, uint32 rejected) = pov.reputation(alice);
        assertEq(rejected, 1);

        vm.prank(creator);
        vm.expectRevert(ProofOfVibe.AlreadyDone.selector);
        pov.approve(id, 0);
    }

    function test_CannotRejectAfterWindow() public {
        uint256 id = _bounty(1);
        vm.prank(alice);
        pov.submitProof(id, "x", _venueSig(id, alice));
        vm.warp(block.timestamp + WINDOW);
        vm.prank(creator);
        vm.expectRevert(ProofOfVibe.WindowClosed.selector);
        pov.reject(id, 0);
    }

    // ── Bounty: birden fazla onaylayıcı ──

    function test_MultipleSolversShareReward() public {
        uint256 id = _bounty(2);
        uint256 a0 = alice.balance;
        uint256 b0 = bob.balance;

        vm.prank(alice);
        pov.submitProof(id, "a", _venueSig(id, alice));
        vm.prank(bob);
        pov.submitProof(id, "b", _venueSig(id, bob));

        vm.prank(carol);
        vm.expectRevert(ProofOfVibe.BountyClosed.selector);
        pov.submitProof(id, "c", _venueSig(id, carol));

        vm.startPrank(creator);
        pov.approve(id, 0);
        pov.approve(id, 1);
        vm.stopPrank();

        assertEq(alice.balance - a0, 0.5 ether);
        assertEq(bob.balance - b0, 0.5 ether);
        assertEq(address(pov).balance, 0);
    }

    function test_SameSolverCannotSubmitTwice() public {
        uint256 id = _bounty(3);
        vm.startPrank(alice);
        pov.submitProof(id, "a", _venueSig(id, alice));
        vm.expectRevert(ProofOfVibe.AlreadyDone.selector);
        pov.submitProof(id, "a2", _venueSig(id, alice));
        vm.stopPrank();
    }

    function test_RefundUnusedAfterExpiry() public {
        uint256 id = _bounty(3); // pay = 0.333.. ether
        vm.prank(alice);
        pov.submitProof(id, "a", _venueSig(id, alice));

        vm.expectRevert(ProofOfVibe.WindowOpen.selector);
        pov.refundUnused(id);

        vm.warp(block.timestamp + 1 hours);
        uint256 before = creator.balance;
        pov.refundUnused(id);
        uint256 share = uint256(1 ether) / 3;
        assertEq(creator.balance - before, 1 ether - share);

        vm.prank(creator);
        pov.approve(id, 0);
        assertEq(address(pov).balance, 0);
    }

    // ── QR check-in ──

    function test_RejectsWrongVenueSignature() public {
        uint256 id = _bounty(1);
        // bob için atılan imzayı alice kullanamaz
        bytes memory sigForBob = _venueSig(id, bob);
        vm.prank(alice);
        vm.expectRevert(ProofOfVibe.BadVenueSignature.selector);
        pov.submitProof(id, "x", sigForBob);
    }

    function test_NoVenueNoSignatureNeeded() public {
        vm.prank(creator);
        uint256 id = pov.createBounty{value: 1 ether}(0, 1, 2, "Trafik fotosu", 1, 5000, 1 hours);
        vm.prank(alice);
        pov.submitProof(id, "ipfs://trafik", "");
        assertEq(pov.getSubmissions(id).length, 1);
    }

    function test_CreatorCannotSolveOwnBounty() public {
        uint256 id = _bounty(1);
        vm.prank(creator);
        vm.expectRevert(ProofOfVibe.AlreadyDone.selector);
        pov.submitProof(id, "x", _venueSig(id, creator));
    }
}
