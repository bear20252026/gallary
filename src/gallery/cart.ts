import type { PrintItem } from './data';

export interface BagLine {
  key: string;
  printId: number;
  title: string;
  artist: string;
  price: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  qty: number;
  isNew?: boolean;
}

export function clampQty(qty: number): number {
  return Math.max(1, Math.min(9, Math.round(qty)));
}

export function buildLineKey(
  printId: number,
  paper: string,
  size: string,
  signature: string,
  frame: string,
): string {
  return `${printId}|${paper}|${size}|${signature}|${frame}`;
}

export function addToBag(
  items: BagLine[],
  print: PrintItem,
  config: {
    paper: string;
    size: string;
    signature: string;
    frame: string;
    qty: number;
  },
): { nextItems: BagLine[]; addedKey: string; isNewLine: boolean } {
  const key = buildLineKey(
    print.id,
    config.paper,
    config.size,
    config.signature,
    config.frame,
  );
  const qtyToAdd = clampQty(config.qty);
  const existing = items.find((it) => it.key === key);
  if (existing) {
    const nextItems = items.map((it) =>
      it.key === key ? { ...it, qty: it.qty + qtyToAdd, isNew: false } : it,
    );
    return { nextItems, addedKey: key, isNewLine: false };
  }
  const nextLine: BagLine = {
    key,
    printId: print.id,
    title: print.title,
    artist: print.artist,
    price: print.price,
    paper: config.paper,
    size: config.size,
    signature: config.signature,
    frame: config.frame,
    qty: qtyToAdd,
    isNew: true,
  };
  return { nextItems: [...items, nextLine], addedKey: key, isNewLine: true };
}

export function updateLineQty(
  items: BagLine[],
  key: string,
  delta: number,
): BagLine[] {
  return items
    .map((it) => (it.key === key ? { ...it, qty: it.qty + delta } : it))
    .filter((it) => it.qty > 0);
}

export function removeLine(items: BagLine[], key: string): BagLine[] {
  return items.filter((it) => it.key !== key);
}

export function getBagCount(items: BagLine[]): number {
  return items.reduce((sum, it) => sum + it.qty, 0);
}

export function getBagSubtotal(items: BagLine[]): number {
  return items.reduce((sum, it) => sum + it.price * it.qty, 0);
}
