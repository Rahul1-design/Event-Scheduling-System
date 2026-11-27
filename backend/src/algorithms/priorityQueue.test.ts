import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allocateSeats,
  compareBookingRequests,
  PriorityQueue,
  type BookingRequest,
} from "./priorityQueue";

describe("PriorityQueue", () => {
  it("pops items in ascending order", () => {
    const queue = new PriorityQueue<number>((a, b) => a - b, [5, 1, 9, 3, 7, 2, 8]);
    const out: number[] = [];
    while (!queue.isEmpty()) out.push(queue.pop() as number);
    assert.deepEqual(out, [1, 2, 3, 5, 7, 8, 9]);
  });

  it("supports interleaved push and pop, peek and size", () => {
    const queue = new PriorityQueue<number>((a, b) => b - a);
    queue.push(3);
    queue.push(10);
    assert.equal(queue.peek(), 10);
    assert.equal(queue.pop(), 10);
    queue.push(4);
    assert.equal(queue.size, 2);
    assert.equal(queue.pop(), 4);
    assert.equal(queue.pop(), 3);
    assert.equal(queue.pop(), undefined);
    assert.equal(queue.peek(), undefined);
  });

  it("sorts a large random input correctly", () => {
    const values = Array.from({ length: 500 }, (_, i) => (i * 7919) % 1009);
    const queue = new PriorityQueue<number>((a, b) => a - b, values);
    const out: number[] = [];
    while (!queue.isEmpty()) out.push(queue.pop() as number);
    assert.deepEqual(out, [...values].sort((a, b) => a - b));
  });
});

const req = (id: string, tier: "REGULAR" | "VIP", seats: number, requestedAt: number): BookingRequest => ({
  id,
  tier,
  seats,
  requestedAt,
});

describe("compareBookingRequests", () => {
  it("puts VIP before regular regardless of time", () => {
    assert.ok(compareBookingRequests(req("a", "VIP", 1, 100), req("b", "REGULAR", 1, 1)) < 0);
  });

  it("uses request time within the same tier, then id", () => {
    assert.ok(compareBookingRequests(req("a", "REGULAR", 1, 1), req("b", "REGULAR", 1, 2)) < 0);
    assert.ok(compareBookingRequests(req("a", "REGULAR", 1, 5), req("b", "REGULAR", 1, 5)) < 0);
  });
});

describe("allocateSeats", () => {
  it("confirms in priority order until seats run out", () => {
    const result = allocateSeats(
      [req("r1", "REGULAR", 4, 1), req("v1", "VIP", 3, 5), req("r2", "REGULAR", 4, 2)],
      8,
    );
    assert.deepEqual(result.confirmed.map((r) => r.id), ["v1", "r1"]);
    assert.deepEqual(result.waitlisted.map((r) => r.id), ["r2"]);
    assert.equal(result.seatsRemaining, 1);
  });

  it("skips a request that does not fit so smaller ones can still be served", () => {
    const result = allocateSeats([req("big", "REGULAR", 5, 1), req("small", "REGULAR", 2, 2)], 4);
    assert.deepEqual(result.confirmed.map((r) => r.id), ["small"]);
    assert.deepEqual(result.waitlisted.map((r) => r.id), ["big"]);
  });

  it("waitlists everything when no seats are available", () => {
    const result = allocateSeats([req("a", "VIP", 1, 1)], 0);
    assert.equal(result.confirmed.length, 0);
    assert.equal(result.waitlisted.length, 1);
  });
});
