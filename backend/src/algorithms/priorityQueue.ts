/**
 * Binary min-heap priority queue plus the booking priority rules.
 *
 * `compare(a, b)` must return a negative number when `a` should be served
 * before `b`. Push and pop are O(log n); peek is O(1).
 */
export class PriorityQueue<T> {
  private readonly heap: T[] = [];

  constructor(
    private readonly compare: (a: T, b: T) => number,
    items: Iterable<T> = [],
  ) {
    for (const item of items) {
      this.push(item);
    }
  }

  get size(): number {
    return this.heap.length;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  peek(): T | undefined {
    return this.heap[0];
  }

  push(item: T): void {
    this.heap.push(item);
    this.siftUp(this.heap.length - 1);
  }

  pop(): T | undefined {
    if (this.heap.length === 0) {
      return undefined;
    }
    const top = this.heap[0];
    const last = this.heap.pop() as T;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  private siftUp(index: number): void {
    let child = index;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (this.compare(this.heap[child], this.heap[parent]) >= 0) break;
      this.swap(child, parent);
      child = parent;
    }
  }

  private siftDown(index: number): void {
    let parent = index;
    const length = this.heap.length;
    for (;;) {
      const left = parent * 2 + 1;
      const right = left + 1;
      let best = parent;
      if (left < length && this.compare(this.heap[left], this.heap[best]) < 0) best = left;
      if (right < length && this.compare(this.heap[right], this.heap[best]) < 0) best = right;
      if (best === parent) break;
      this.swap(parent, best);
      parent = best;
    }
  }

  private swap(a: number, b: number): void {
    [this.heap[a], this.heap[b]] = [this.heap[b], this.heap[a]];
  }
}

export type SeatTier = "REGULAR" | "VIP";

export interface BookingRequest {
  id: string;
  seats: number;
  tier: SeatTier;
  /** Epoch milliseconds when the request was made. */
  requestedAt: number;
}

const tierRank: Record<SeatTier, number> = { VIP: 0, REGULAR: 1 };

/**
 * Priority rules, in order:
 *  1. VIP requests before regular requests.
 *  2. Earlier requests before later ones (first come, first served).
 *  3. Request id, so the order is always deterministic.
 */
export function compareBookingRequests(a: BookingRequest, b: BookingRequest): number {
  return (
    tierRank[a.tier] - tierRank[b.tier] ||
    a.requestedAt - b.requestedAt ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export interface SeatAllocation {
  confirmed: BookingRequest[];
  waitlisted: BookingRequest[];
  seatsRemaining: number;
}

/**
 * Serves requests in priority order. A request that does not fit in the
 * remaining seats is waitlisted and processing continues, so a smaller,
 * lower-priority request can still use seats that would otherwise be wasted.
 */
export function allocateSeats(requests: readonly BookingRequest[], seatsAvailable: number): SeatAllocation {
  const queue = new PriorityQueue(compareBookingRequests, requests);
  const confirmed: BookingRequest[] = [];
  const waitlisted: BookingRequest[] = [];
  let remaining = Math.max(0, seatsAvailable);
  while (!queue.isEmpty()) {
    const request = queue.pop() as BookingRequest;
    if (request.seats > 0 && request.seats <= remaining) {
      confirmed.push(request);
      remaining -= request.seats;
    } else {
      waitlisted.push(request);
    }
  }
  return { confirmed, waitlisted, seatsRemaining: remaining };
}
