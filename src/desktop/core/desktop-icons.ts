export type Point = { x: number; y: number };
export type Mode = "auto" | "grid" | "free";
export const tile = { width: 86, height: 90 };

export function constrain(point: Point, width: number, height: number): Point {
	return {
		x: Math.max(0, Math.min(width - tile.width, point.x)),
		y: Math.max(0, Math.min(height - tile.height, point.y)),
	};
}

export function arrange(
	ids: string[],
	width: number,
	height: number,
	mode: Mode,
	positions: Record<string, Point>,
	moved?: string,
): Record<string, Point> {
	const cells: Point[] = [];
	const result: Record<string, Point> = {};
	const cols = Math.max(1, Math.floor((width - 16) / 94));
	const rows = Math.max(1, Math.floor((height - 20) / 98));
	for (let x = 0; x < cols; x++)
		for (let y = 0; y < rows; y++)
			cells.push(constrain({ x: 12 + x * 94, y: 18 + y * 98 }, width, height));
	function available(p: Point) {
		return Object.values(result).every(
			(q) =>
				Math.abs(p.x - q.x) >= tile.width || Math.abs(p.y - q.y) >= tile.height,
		);
	}
	// Existing icons claim their places first. A dropped icon uses the nearest vacancy.
	for (const id of moved
		? [...ids.filter((key) => key !== moved), moved]
		: ids) {
		const wanted = mode === "auto" ? undefined : positions[id];
		const point = wanted && constrain(wanted, width, height);
		if (point && mode === "free" && available(point)) {
			result[id] = point;
			continue;
		}
		const distance = (p: Point) =>
			point ? Math.hypot(point.x - p.x, point.y - p.y) : 0;
		const open = cells
			.filter(available)
			.sort((a, b) => distance(a) - distance(b));
		result[id] = open[0] ?? cells[Object.keys(result).length % cells.length];
	}
	return result;
}
