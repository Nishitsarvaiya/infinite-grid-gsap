import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

export default class InfiniteGrid {
	constructor({ el, sources, data, originalSize }) {
		this.$container = el;
		this.sources = sources;
		this.data = data;
		this.originalSize = originalSize;

		this.scroll = {
			ease: 0.06,
			current: { x: 0, y: 0 },
			target: { x: 0, y: 0 },
			last: { x: 0, y: 0 },
			delta: { x: { c: 0, t: 0 }, y: { c: 0, t: 0 } },
		};

		this.isDragging = false;
		this.drag = { startX: 0, startY: 0, scrollX: 0, scrollY: 0 };

		this.mouse = {
			x: { t: 0.5, c: 0.5 },
			y: { t: 0.5, c: 0.5 },
			press: { t: 0, c: 0 },
		};

		this.items = [];

		this.view = 'grid';
		this.frozen = false;
		this.isAnimating = false;

		this.onResize = this.onResize.bind(this);
		this.onWheel = this.onWheel.bind(this);
		this.onMouseMove = this.onMouseMove.bind(this);
		this.onMouseDown = this.onMouseDown.bind(this);
		this.onMouseUp = this.onMouseUp.bind(this);
		this.render = this.render.bind(this);

		window.addEventListener('resize', this.onResize);
		window.addEventListener('wheel', this.onWheel, { passive: false });
		window.addEventListener('mousemove', this.onMouseMove);
		this.$container.addEventListener('mousedown', this.onMouseDown);
		window.addEventListener('mouseup', this.onMouseUp);

		this.observer = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				entry.target.classList.toggle('visible', entry.isIntersecting);
			});
		});

		this.onResize();
		this.buildListUI();
		this.bindToggle();
		this.render();
		this.initIntro();
		this.intro();
	}

	bindToggle() {
		document.querySelectorAll('.view-toggle button').forEach((btn) => {
			btn.addEventListener('click', () => this.setView(btn.dataset.view));
		});
	}

	setView(view) {
		if (view === this.view || this.isAnimating) return;
		this.view = view;
		document.querySelectorAll('.view-toggle button').forEach((btn) => {
			btn.classList.toggle('active', btn.dataset.view === view);
		});
		if (view === 'list') this.toListView();
		else this.toGridView();
	}

	buildListUI() {
		this.$list = document.createElement('div');
		this.$list.classList.add('list-view');
		this.data.forEach((_, i) => {
			const row = document.createElement('div');
			row.classList.add('list-row');
			const num = document.createElement('span');
			num.classList.add('num');
			num.textContent = String(i + 1).padStart(2, '0');
			const title = document.createElement('span');
			title.classList.add('title');
			title.textContent = this.sources[i % this.sources.length].title;
			row.appendChild(num);
			row.appendChild(title);
			row.addEventListener('mouseenter', () => this.focusListItem(i));
			this.$list.appendChild(row);
		});
		this.$container.parentElement.appendChild(this.$list);
	}

	focusListItem(index) {
		if (!this.reps || this.view !== 'list') return;
		this.reps.forEach(({ item }, baseIndex) => {
			gsap.set(item.el, { zIndex: baseIndex === index ? 100 : 10 + baseIndex });
		});
		[...this.$list.children].forEach((row, i) => row.classList.toggle('active', i === index));
	}

	toListView(immediate = false) {
		this.frozen = true;
		this.isAnimating = true;
		this.isDragging = false;
		document.documentElement.classList.remove('dragging');
		this.$container.classList.add('list-mode');

		// pick, per base item, the on-screen copy closest to the viewport center
		this.reps = new Map();
		this.items.forEach((item) => {
			const rect = item.el.getBoundingClientRect();
			const dist = Math.hypot(
				rect.x + rect.width * 0.5 - this.winW * 0.5,
				rect.y + rect.height * 0.5 - this.winH * 0.5
			);
			const current = this.reps.get(item.baseIndex);
			if (!current || dist < current.dist) this.reps.set(item.baseIndex, { item, dist });
		});

		const ratio = this.items[0].h / this.items[0].w;
		this.stack = { w: Math.min(this.winW * 0.24, 360) };
		this.stack.h = this.stack.w * ratio;
		this.stack.x = this.winW - this.stack.w - this.winW * 0.04;
		this.stack.y = this.winH * 0.5 - this.stack.h * 0.5;

		const dur = immediate ? 0 : 1.4;
		const tl = gsap.timeline({
			onComplete: () => {
				this.isAnimating = false;
			},
		});

		let order = 0;
		this.items.forEach((item) => {
			const isRep = this.reps.get(item.baseIndex).item === item;
			if (isRep) {
				const rect = item.el.getBoundingClientRect();
				// re-sync gsap's transform cache — the render loop writes transforms directly
				gsap.set(item.el, { x: rect.x, y: rect.y, zIndex: 10 + item.baseIndex });
				gsap.set(item.img, {
					scale: 1.5 + 0.2 * this.mouse.press.c * item.ease,
					xPercent: -this.mouse.x.c * item.ease * 10,
					yPercent: -this.mouse.y.c * item.ease * 10,
				});
				const at = order * 0.06;
				tl.to(item.el, { x: this.stack.x, y: this.stack.y, duration: dur, ease: 'expo.inOut' }, at);
				tl.to(item.container, { width: this.stack.w, height: this.stack.h, duration: dur, ease: 'expo.inOut' }, at);
				tl.to(item.img, { scale: 1, xPercent: 0, yPercent: 0, duration: dur, ease: 'expo.inOut' }, at);
				order++;
			} else {
				tl.to(item.el, { opacity: 0, duration: immediate ? 0 : 0.5, ease: 'power2.out' }, 0);
			}
		});

		this.$list.classList.add('visible');
		gsap.killTweensOf(this.$list.children);
		gsap.fromTo(
			this.$list.children,
			{ y: 24, opacity: 0 },
			{ y: 0, opacity: 1, duration: immediate ? 0 : 0.9, ease: 'expo.out', stagger: immediate ? 0 : 0.05, delay: immediate ? 0 : 0.4 }
		);
	}

	toGridView() {
		this.isAnimating = true;
		this.$container.classList.remove('list-mode');

		this.$list.classList.remove('visible');
		gsap.killTweensOf(this.$list.children);
		gsap.to(this.$list.children, { y: -12, opacity: 0, duration: 0.35, ease: 'power2.in', stagger: 0.02 });
		[...this.$list.children].forEach((row) => row.classList.remove('active'));

		const tl = gsap.timeline({
			onComplete: () => {
				this.frozen = false;
				this.isAnimating = false;
			},
		});

		let order = 0;
		this.items.forEach((item) => {
			const isRep = this.reps.get(item.baseIndex).item === item;
			if (isRep) {
				// target = exactly what the frozen render formula will produce on resume
				const newX = 5 * this.scroll.delta.x.c * item.ease + (this.mouse.x.c - 0.5) * item.rect.width * 0.6;
				const newY = 5 * this.scroll.delta.y.c * item.ease + (this.mouse.y.c - 0.5) * item.rect.height * 0.6;
				const fx = item.x + this.scroll.current.x + item.extraX + newX;
				const fy = item.y + this.scroll.current.y + item.extraY + newY;
				const at = order * 0.05;
				tl.to(item.el, { x: fx, y: fy, duration: 1.4, ease: 'expo.inOut' }, at);
				tl.to(item.container, { width: item.w, height: item.h, duration: 1.4, ease: 'expo.inOut' }, at);
				tl.to(
					item.img,
					{
						scale: 1.5 + 0.2 * this.mouse.press.c * item.ease,
						xPercent: -this.mouse.x.c * item.ease * 10,
						yPercent: -this.mouse.y.c * item.ease * 10,
						duration: 1.4,
						ease: 'expo.inOut',
					},
					at
				);
				tl.set(item.el, { clearProps: 'zIndex' }, '>');
				order++;
			} else {
				tl.to(item.el, { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.4);
			}
		});
	}

	initIntro() {
		this.introItems = [...this.$container.querySelectorAll('.item-wrapper')].filter((item) => {
			const rect = item.getBoundingClientRect();
			return (
				rect.x > -rect.width &&
				rect.x < window.innerWidth + rect.width &&
				rect.y > -rect.height &&
				rect.y < window.innerHeight + rect.height
			);
		});
		this.introItems.forEach((item) => {
			const rect = item.getBoundingClientRect();
			const x = -rect.x + window.innerWidth * 0.5 - rect.width * 0.5;
			const y = -rect.y + window.innerHeight * 0.5 - rect.height * 0.5;
			gsap.set(item, { x, y });
		});
	}

	intro() {
		gsap.to(this.introItems.reverse(), {
			duration: 2,
			ease: 'expo.inOut',
			x: 0,
			y: 0,
			stagger: 0.08,
		});
	}

	onResize() {
		const wasList = this.view === 'list';
		this.winW = window.innerWidth;
		this.winH = window.innerHeight;

		this.tileSize = {
			w: this.winW,
			h: this.winW * (this.originalSize.h / this.originalSize.w),
		};

		this.scroll.current = { x: 0, y: 0 };
		this.scroll.target = { x: 0, y: 0 };
		this.scroll.last = { x: 0, y: 0 };

		this.$container.innerHTML = '';

		const baseItems = this.data.map((d, i) => {
			const scaleX = this.tileSize.w / this.originalSize.w;
			const scaleY = this.tileSize.h / this.originalSize.h;
			const source = this.sources[i % this.sources.length];
			const itemScale = this.winW / 1920;
			return {
				src: source.src,
				title: source.title,
				x: (d.x !== undefined ? d.x : d.left) * scaleX,
				y: (d.y !== undefined ? d.y : d.top) * scaleY,
				w: (d.w !== undefined ? d.w : d.width) * itemScale,
				h: (d.h !== undefined ? d.h : d.height) * itemScale,
			};
		});

		this.items = [];
		const repsX = [0, this.tileSize.w];
		const repsY = [0, this.tileSize.h];

		baseItems.forEach((base, baseIndex) => {
			repsX.forEach((offsetX) => {
				repsY.forEach((offsetY) => {
					const el = document.createElement('div');
					el.classList.add('item');
					el.style.width = `${base.w}px`;

					const wrapper = document.createElement('div');
					wrapper.classList.add('item-wrapper');
					el.appendChild(wrapper);

					const itemImage = document.createElement('div');
					itemImage.classList.add('item-image');
					itemImage.style.width = `${base.w}px`;
					itemImage.style.height = `${base.h}px`;
					wrapper.appendChild(itemImage);

					const img = new Image();
					img.src = `/images/${base.src}`;
					itemImage.appendChild(img);

					const title = document.createElement('div');
					title.classList.add('text');
					title.innerHTML = base.title;
					const split = new SplitText(title, { type: 'lines', mask: 'lines', linesClass: 'line' });
					split.lines.forEach((line, i) => {
						line.style.transitionDelay = `${i * 0.15}s`;
						line.parentElement.style.transitionDelay = `${i * 0.15}s`;
					});
					wrapper.appendChild(title);
					this.$container.appendChild(el);
					this.observer.observe(title);

					this.items.push({
						baseIndex,
						el,
						container: itemImage,
						wrapper,
						img,
						x: base.x + offsetX,
						y: base.y + offsetY,
						w: base.w,
						h: base.h,
						extraX: 0,
						extraY: 0,
						rect: el.getBoundingClientRect(),
						ease: Math.random() * 0.5 + 0.5,
					});
				});
			});
		});

		this.tileSize.w *= 2;
		this.tileSize.h *= 2;

		this.scroll.current.x = this.scroll.target.x = this.scroll.last.x = -this.winW * 0.1;
		this.scroll.current.y = this.scroll.target.y = this.scroll.last.y = -this.winH * 0.1;

		if (wasList) {
			// grid was rebuilt at grid positions — snap straight back into list layout
			this.frozen = false;
			this.items.forEach((item) => {
				const fx = item.x + this.scroll.current.x + item.extraX;
				const fy = item.y + this.scroll.current.y + item.extraY;
				item.el.style.transform = `translate(${fx}px, ${fy}px)`;
			});
			this.toListView(true);
		}
	}

	onWheel(e) {
		e.preventDefault();
		if (this.frozen) return;
		const factor = 0.4;
		this.scroll.target.x -= e.deltaX * factor;
		this.scroll.target.y -= e.deltaY * factor;
	}

	onMouseDown(e) {
		if (this.frozen) return;
		e.preventDefault();
		this.isDragging = true;
		document.documentElement.classList.add('dragging');
		this.mouse.press.t = 1;
		this.drag.startX = e.clientX;
		this.drag.startY = e.clientY;
		this.drag.scrollX = this.scroll.target.x;
		this.drag.scrollY = this.scroll.target.y;
	}

	onMouseUp() {
		this.isDragging = false;
		document.documentElement.classList.remove('dragging');
		this.mouse.press.t = 0;
	}

	onMouseMove(e) {
		this.mouse.x.t = e.clientX / this.winW;
		this.mouse.y.t = e.clientY / this.winH;

		if (this.isDragging) {
			const dx = e.clientX - this.drag.startX;
			const dy = e.clientY - this.drag.startY;
			this.scroll.target.x = this.drag.scrollX + dx;
			this.scroll.target.y = this.drag.scrollY + dy;
		}
	}

	render() {
		if (this.frozen) {
			requestAnimationFrame(this.render);
			return;
		}

		this.scroll.current.x += (this.scroll.target.x - this.scroll.current.x) * this.scroll.ease;
		this.scroll.current.y += (this.scroll.target.y - this.scroll.current.y) * this.scroll.ease;

		this.scroll.delta.x.t = this.scroll.current.x - this.scroll.last.x;
		this.scroll.delta.y.t = this.scroll.current.y - this.scroll.last.y;
		this.scroll.delta.x.c += (this.scroll.delta.x.t - this.scroll.delta.x.c) * 0.08;
		this.scroll.delta.y.c += (this.scroll.delta.y.t - this.scroll.delta.y.c) * 0.08;
		this.mouse.x.c += (this.mouse.x.t - this.mouse.x.c) * 0.08;
		this.mouse.y.c += (this.mouse.y.t - this.mouse.y.c) * 0.08;
		this.mouse.press.c += (this.mouse.press.t - this.mouse.press.c) * 0.08;

		const dirX = this.scroll.current.x > this.scroll.last.x ? 'right' : 'left';
		const dirY = this.scroll.current.y > this.scroll.last.y ? 'down' : 'up';

		this.items.forEach((item) => {
			const newX = 5 * this.scroll.delta.x.c * item.ease + (this.mouse.x.c - 0.5) * item.rect.width * 0.6;
			const newY = 5 * this.scroll.delta.y.c * item.ease + (this.mouse.y.c - 0.5) * item.rect.height * 0.6;
			const scrollX = this.scroll.current.x;
			const scrollY = this.scroll.current.y;
			const posX = item.x + scrollX + item.extraX + newX;
			const posY = item.y + scrollY + item.extraY + newY;

			const beforeX = posX > this.winW;
			const afterX = posX + item.rect.width < 0;
			if (dirX === 'right' && beforeX) item.extraX -= this.tileSize.w;
			if (dirX === 'left' && afterX) item.extraX += this.tileSize.w;

			const beforeY = posY > this.winH;
			const afterY = posY + item.rect.height < 0;
			if (dirY === 'down' && beforeY) item.extraY -= this.tileSize.h;
			if (dirY === 'up' && afterY) item.extraY += this.tileSize.h;

			const fx = item.x + scrollX + item.extraX + newX;
			const fy = item.y + scrollY + item.extraY + newY;
			item.el.style.transform = `translate(${fx}px, ${fy}px)`;
			item.img.style.transform = `scale(${1.5 + 0.2 * this.mouse.press.c * item.ease}) translate(${-this.mouse.x.c * item.ease * 10}%, ${-this.mouse.y.c * item.ease * 10}%)`;
		});

		this.scroll.last.x = this.scroll.current.x;
		this.scroll.last.y = this.scroll.current.y;

		requestAnimationFrame(this.render);
	}

	destroy() {
		window.removeEventListener('resize', this.onResize);
		window.removeEventListener('wheel', this.onWheel);
		window.removeEventListener('mousemove', this.onMouseMove);
		this.$container.removeEventListener('mousedown', this.onMouseDown);
		window.removeEventListener('mouseup', this.onMouseUp);
		this.observer.disconnect();
	}
}
