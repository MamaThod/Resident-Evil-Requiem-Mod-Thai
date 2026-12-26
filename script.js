// 1. ประกาศ Lenis ไว้ข้างนอกสุด (พร้อม fallback หาก CDN โหลดช้าหรือผู้ใช้เปิด Reduce Motion)
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis = null;

function initLenis() {
    if (prefersReducedMotion || typeof Lenis === 'undefined') return;

    lenis = new Lenis({
        lerp: 0.08,
        wheelMultiplier: 1,
        smoothWheel: true,
        orientation: 'vertical',
        gestureOrientation: 'vertical',
    });

    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
}

function smoothScrollTo(target, duration = 1.6) {
    if (lenis) {
        lenis.scrollTo(target, {
            duration,
            offset: 0,
            easing: (t) => 1 - Math.pow(1 - t, 4),
        });
        return;
    }

    if (target === 0 || target === '#top') {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        return;
    }

    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) {
        el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
}

// 2. ทำงานทันทีเมื่อ DOM พร้อม (ไม่ต้องรอโหลดรูปทั้งหน้า)
document.addEventListener('DOMContentLoaded', () => {
    initLenis();

    // --- ลิงก์นำทางภายในหน้า (รวม #top เพื่อไม่ให้ซ้ำซ้อน) ---
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            if (!targetId || targetId === '#') return;
            e.preventDefault();

            if (targetId === '#top') {
                smoothScrollTo(0, 2);
            } else {
                smoothScrollTo(targetId, 1.6);
            }
        });
    });

    // --- ระบบแยกตัวอักษรสั่น (text_shaker) รองรับสระ/วรรณยุกต์ไทย ---
    if (!prefersReducedMotion) {
        document.querySelectorAll('.text_shaker').forEach((textContainer) => {
            const content = textContainer.innerText;
            if (!content) return;

            textContainer.setAttribute('aria-label', content);
            textContainer.innerHTML = '';

            const chars = [];
            for (const char of content) {
                if (char.match(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/) && chars.length > 0) {
                    chars[chars.length - 1] += char;
                } else {
                    chars.push(char);
                }
            }

            const fragment = document.createDocumentFragment();
            chars.forEach((char) => {
                const span = document.createElement('span');
                span.innerText = char === ' ' ? '\u00A0' : char;
                span.classList.add('letter');
                span.setAttribute('aria-hidden', 'true');

                const randomDelay = Math.random() * -2;
                const randomDuration = 0.1 + Math.random() * 0.2;

                span.style.animationDelay = `${randomDelay}s`;
                span.style.animationDuration = `${randomDuration}s`;

                fragment.appendChild(span);
            });
            textContainer.appendChild(fragment);
        });
    }

    // --- ระบบปุ่ม Back (ทำงานครั้งเดียว ไม่เด้ง 2 รอบ) ---
    const backButton = document.querySelector('.detail');
    if (backButton) {
        const triggerBack = () => {
            if (window.history.length > 1) {
                window.history.back();
            } else {
                smoothScrollTo(0, 1.2);
            }
        };

        backButton.addEventListener('click', triggerBack);
        backButton.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerBack();
            }
        });
    }

    // --- ระบบสไลด์โชว์รูปตัวอย่าง (Preview Slideshow) ---
    const previewArea = document.querySelector('.preview-area');
    const previewViewport = document.querySelector('.preview-area-for-item');
    const items = document.querySelectorAll('.item-time');
    const preArea = document.querySelector('.item-pre-area');
    const slideDuration = 5000;
    let currentIndex = 0;
    let slideInterval = null;
    let isSlidePaused = false;

    function resetTimer() {
        clearTimeout(slideInterval);
        if (!isSlidePaused && items.length > 1) {
            slideInterval = setTimeout(nextSlide, slideDuration);
        }
    }

    function goToSlide(index) {
        if (!preArea || items.length === 0) return;
        currentIndex = (index + items.length) % items.length;

        preArea.style.left = `-${currentIndex * 100}%`;

        items.forEach((item) => item.classList.remove('active'));
        void items[currentIndex].offsetWidth;
        items[currentIndex].classList.add('active');

        resetTimer();
    }

    function nextSlide() {
        goToSlide(currentIndex + 1);
    }

    function prevSlide() {
        goToSlide(currentIndex - 1);
    }

    function setSlideshowPaused(paused) {
        isSlidePaused = paused;
        if (previewArea) {
            previewArea.classList.toggle('paused', paused);
        }
        if (paused) {
            clearTimeout(slideInterval);
        } else {
            resetTimer();
        }
    }

    document.querySelectorAll('.bt-l, .bt-l-mobile').forEach((btn) => {
        btn.addEventListener('click', prevSlide);
    });

    document.querySelectorAll('.bt-r, .bt-r-mobile').forEach((btn) => {
        btn.addEventListener('click', nextSlide);
    });

    items.forEach((item, index) => {
        item.addEventListener('click', () => {
            goToSlide(index);
        });
    });

    // หยุดสไลด์ชั่วคราวเมื่อเอาเมาส์ชี้
    if (previewArea) {
        previewArea.addEventListener('mouseenter', () => setSlideshowPaused(true));
        previewArea.addEventListener('mouseleave', () => {
            if (!isLightboxOpen()) setSlideshowPaused(false);
        });
    }

    // รองรับการปัดนิ้วซ้าย-ขวาบนมือถือ
    if (previewViewport) {
        let touchStartX = 0;
        let touchStartY = 0;

        previewViewport.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].clientX;
            touchStartY = e.changedTouches[0].clientY;
        }, { passive: true });

        previewViewport.addEventListener('touchend', (e) => {
            const dx = e.changedTouches[0].clientX - touchStartX;
            const dy = e.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) nextSlide();
                else prevSlide();
            }
        }, { passive: true });
    }

    goToSlide(0);

    // --- ระบบฝนตก (Rain Effect) แบบประหยัด GPU + กัน loop ซ้อน ---
    const canvas = document.getElementById('rainCanvas');
    const rainToggleBtn = document.getElementById('rainToggleBtn');

    if (canvas) {
        const ctx = canvas.getContext('2d');
        let savedRain = null;
        try {
            savedRain = localStorage.getItem('re9_rain_enabled');
        } catch {
            savedRain = null;
        }
        let isRainOn = savedRain !== null ? savedRain === 'true' : !prefersReducedMotion;
        let rainRafId = null;
        let drops = [];

        const BUCKET_ALPHAS = [0.35, 0.55, 0.75];
        const DROP_COLOR = 'rgb(174,194,224)';
        const DROP_WIDTH = 1.5;

        function getMaxDrops() {
            return window.innerWidth < 768 ? 140 : 280;
        }

        function createDrop() {
            return {
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                length: Math.random() * 20 + 10,
                speed: Math.random() * 10 + 28,
                bucket: Math.floor(Math.random() * BUCKET_ALPHAS.length),
            };
        }

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            const maxDrops = getMaxDrops();
            while (drops.length < maxDrops) drops.push(createDrop());
            if (drops.length > maxDrops) drops.length = maxDrops;
        }

        function stopRain() {
            if (rainRafId !== null) {
                cancelAnimationFrame(rainRafId);
                rainRafId = null;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        function draw() {
            if (!isRainOn || document.hidden) {
                rainRafId = null;
                return;
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = DROP_COLOR;
            ctx.lineWidth = DROP_WIDTH;

            for (let b = 0; b < BUCKET_ALPHAS.length; b++) {
                ctx.globalAlpha = BUCKET_ALPHAS[b];
                ctx.beginPath();
                for (let i = 0; i < drops.length; i++) {
                    const drop = drops[i];
                    if (drop.bucket !== b) continue;
                    ctx.moveTo(drop.x, drop.y);
                    ctx.lineTo(drop.x + DROP_WIDTH, drop.y + drop.length);

                    drop.y += drop.speed;
                    if (drop.y > canvas.height) {
                        drop.y = -drop.length;
                        drop.x = Math.random() * canvas.width;
                    }
                }
                ctx.stroke();
            }

            rainRafId = requestAnimationFrame(draw);
        }

        function startRain() {
            if (rainRafId !== null || !isRainOn || document.hidden) return;
            rainRafId = requestAnimationFrame(draw);
        }

        function syncRainBtn() {
            if (!rainToggleBtn) return;
            rainToggleBtn.classList.toggle('off', !isRainOn);
        }

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (rainRafId !== null) {
                    cancelAnimationFrame(rainRafId);
                    rainRafId = null;
                }
            } else if (isRainOn) {
                startRain();
            }
        });

        syncRainBtn();
        if (isRainOn) startRain();

        if (rainToggleBtn) {
            rainToggleBtn.addEventListener('click', () => {
                isRainOn = !isRainOn;
                try {
                    localStorage.setItem('re9_rain_enabled', String(isRainOn));
                } catch {
                    // ignore storage error
                }
                syncRainBtn();
                if (isRainOn) {
                    startRain();
                } else {
                    stopRain();
                }
            });
        }
    }

    // --- Mobile Menu Toggle ---
    const burgerMenu = document.querySelector('.burger-menu');
    const navMenu = document.querySelector('.area-r');

    function closeMobileMenu() {
        if (!burgerMenu || !navMenu) return;
        navMenu.classList.remove('active');
        burgerMenu.classList.remove('active');
    }

    if (burgerMenu && navMenu) {
        burgerMenu.addEventListener('click', () => {
            navMenu.classList.toggle('active');
            burgerMenu.classList.toggle('active');
        });

        navMenu.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', closeMobileMenu);
        });
    }

    // --- ระบบ Scroll Reveal (โผล่แล้วค้างไว้ ไม่หายเมื่อเลื่อนผ่าน) ---
    const revealEls = document.querySelectorAll('.reveal');
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        revealEls.forEach((el) => el.classList.add('active'));
    } else {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.05,
            rootMargin: '0px 0px -10px 0px',
        });

        revealEls.forEach((el) => revealObserver.observe(el));
    }

    // --- ระบบ Lightbox คลิกขยายดูรูปขนาดเต็ม ---
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxPrev = document.getElementById('lightboxPrev');
    const lightboxNext = document.getElementById('lightboxNext');

    let currentGroup = [];
    let currentLightboxIndex = 0;

    function isLightboxOpen() {
        return Boolean(lightbox && lightbox.classList.contains('open'));
    }

    function renderLightbox() {
        const imgEl = currentGroup[currentLightboxIndex];
        if (!imgEl || !lightboxImg) return;

        lightboxImg.src = imgEl.currentSrc || imgEl.src;
        lightboxImg.alt = imgEl.alt || '';

        if (lightboxCaption) {
            const label = imgEl.alt ? `${imgEl.alt} ` : '';
            lightboxCaption.textContent = currentGroup.length > 1
                ? `${label}(${currentLightboxIndex + 1} / ${currentGroup.length})`
                : label;
        }

        const showNav = currentGroup.length > 1;
        if (lightboxPrev) lightboxPrev.classList.toggle('hidden', !showNav);
        if (lightboxNext) lightboxNext.classList.toggle('hidden', !showNav);
    }

    function openLightbox(imgEl) {
        if (!lightbox) return;
        const groupName = imgEl.getAttribute('data-lightbox');
        currentGroup = Array.from(document.querySelectorAll(`img[data-lightbox="${groupName}"]`));
        currentLightboxIndex = Math.max(0, currentGroup.indexOf(imgEl));

        renderLightbox();
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        if (lenis) lenis.stop();
        setSlideshowPaused(true);
    }

    function closeLightbox() {
        if (!lightbox || !isLightboxOpen()) return;
        lightbox.classList.remove('open');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lenis) lenis.start();
        setSlideshowPaused(false);
    }

    function stepLightbox(delta) {
        if (currentGroup.length <= 1) return;
        currentLightboxIndex = (currentLightboxIndex + delta + currentGroup.length) % currentGroup.length;
        renderLightbox();
    }

    document.querySelectorAll('img[data-lightbox]').forEach((img) => {
        img.addEventListener('click', () => openLightbox(img));
    });

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (lightboxPrev) lightboxPrev.addEventListener('click', () => stepLightbox(-1));
    if (lightboxNext) lightboxNext.addEventListener('click', () => stepLightbox(1));

    if (lightbox) {
        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox) closeLightbox();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (isLightboxOpen()) closeLightbox();
            closeMobileMenu();
        } else if (isLightboxOpen()) {
            if (e.key === 'ArrowLeft') stepLightbox(-1);
            else if (e.key === 'ArrowRight') stepLightbox(1);
        }
    });
});
