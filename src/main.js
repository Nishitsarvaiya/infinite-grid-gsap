import InfiniteGrid from './InfiniteGrid';

export default class Index {
	constructor() {
		window.addEventListener('resize', this.resize.bind(this));
		this.resize();

		this.sources = [
			{
				src: '1.avif',
				title: 'Tangled Currents',
			},
			{
				src: '2.avif',
				title: 'Lost Cadence',
			},
			{
				src: '3.avif',
				title: 'Amber Solitude',
			},
			{
				src: '4.avif',
				title: 'Restless Calm',
			},
			{
				src: '5.avif',
				title: 'Absent Presence',
			},
			{
				src: '6.avif',
				title: 'Fragile Textures',
			},
			{
				src: '7.avif',
				title: 'Crimson & Clay',
			},
		];

		const numItems = 12;
		const cols = 4;
		const rows = Math.ceil(numItems / cols);
		const cellW = 1600 / cols;
		const cellH = 1100 / rows;

		const seedRandom = (s) => {
			const x = Math.sin(s) * 10000;
			return x - Math.floor(x);
		};

		this.data = Array.from({ length: numItems }, (_, i) => {
			const col = i % cols;
			const row = Math.floor(i / cols);
			const stagger = row % 2 === 0 ? 0 : cellW * 0.4;
			const jitterX = (seedRandom(i + 1) * 2 - 1) * 40;
			const jitterY = (seedRandom(i + 2) * 2 - 1) * 30;
			return {
				id: 22 + i,
				width: 200,
				height: 250,
				left: Math.round((col * cellW + (cellW - 200) / 2 + stagger + jitterX + 1600) % 1600),
				top: Math.round(row * cellH + (cellH - 250) / 2 + jitterY),
			};
		});
		new InfiniteGrid({
			el: document.querySelector('.infinite-grid'),
			sources: this.sources,
			data: this.data,
			originalSize: { w: 1600, h: 1100 },
		});
	}
	resize() {
		document.documentElement.style.setProperty('--rvw', `${document.documentElement.clientWidth / 100}px`);
	}
}
window.addEventListener('load', () => {
	new Index();
});
