/**
 * LETROBOX - Cinema Atmospheric Stardust & Ambient Lighting
 * Plano de fundo cinematográfico sutil estilo Apple TV+ / HBO Max.
 * Poeira estelar e feixe de projeção flutuante em ritmo orgânico,
 * iluminação ambiente suave e reação fluida ao mouse sem teias agressivas.
 */

class InteractiveBackground {
  constructor() {
    this.mouseX = window.innerWidth / 2;
    this.mouseY = window.innerHeight / 2;
    this.targetX = this.mouseX;
    this.targetY = this.mouseY;
    this.isMouseOnScreen = false;
    this.isTabActive = true;
    this.particles = [];
    this.pulses = [];

    // Densidade equilibrada e elegante (estilo poeira em feixe de luz)
    this.numParticles = window.innerWidth < 768 ? 32 : 55;
    this.maxConnectDist = 85;
    this.maxConnectDistSq = this.maxConnectDist * this.maxConnectDist;
    this.animFrameId = null;
    this.resizePending = false;

    this.init();
  }

  init() {
    this.createDomElements();
    this.initParticles();
    this.bindEvents();
    this.animate();
  }

  createDomElements() {
    // 1. Container geral de fundo interativo
    let container = document.getElementById('cinematic-interactive-bg');
    if (!container) {
      container = document.createElement('div');
      container.id = 'cinematic-interactive-bg';
      container.className = 'cinematic-interactive-bg';
      container.setAttribute('aria-hidden', 'true');
      document.body.prepend(container);
    }

    // 2. Luz de estúdio / Holofote ambiente suave
    let spotlight = document.getElementById('cursor-spotlight-glow');
    if (!spotlight) {
      spotlight = document.createElement('div');
      spotlight.id = 'cursor-spotlight-glow';
      spotlight.className = 'cursor-spotlight-glow';
      container.appendChild(spotlight);
    }
    this.spotlightEl = spotlight;

    // 3. Canvas de poeira estelar atmosférica
    let canvas = document.getElementById('cine-particles-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'cine-particles-canvas';
      canvas.className = 'cine-particles-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      container.appendChild(canvas);
    } else if (canvas.parentElement !== container) {
      container.appendChild(canvas);
    }
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resizeCanvas();
  }

  resizeCanvas() {
    if (!this.canvas) return;
    this.width = this.canvas.width = window.innerWidth;
    this.height = this.canvas.height = window.innerHeight;
  }

  initParticles() {
    this.particles = [];

    // Paleta refinada cinematográfica: ouro âmbar, luz de vela e estelar suave
    const colorTypes = [
      { r: 245, g: 158, b: 11 },  // Âmbar dourado
      { r: 251, g: 191, b: 36 },  // Luz dourada suave
      { r: 253, g: 230, b: 138 }, // Champanhe / Vela
      { r: 255, g: 255, b: 255 }, // Ponto de luz branco translúcido
      { r: 186, g: 230, b: 253 }  // Reflexo azulado etéreo
    ];

    for (let i = 0; i < this.numParticles; i++) {
      const col = colorTypes[Math.floor(Math.random() * colorTypes.length)];
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(Math.random() * 0.32 + 0.08), // Flutuação suave para cima (poeira em feixe de luz)
        radius: Math.random() * 1.1 + 0.7,  // Micro-partículas discretas
        baseAlpha: Math.random() * 0.28 + 0.12,
        pulseSpeed: Math.random() * 0.02 + 0.01,
        pulsePhase: Math.random() * Math.PI * 2,
        color: col
      });
    }
  }

  bindEvents() {
    // Redimensionamento eficiente com throttling via requestAnimationFrame
    window.addEventListener('resize', () => {
      if (!this.resizePending) {
        this.resizePending = true;
        requestAnimationFrame(() => {
          this.resizeCanvas();
          this.initParticles();
          this.resizePending = false;
        });
      }
    }, { passive: true });

    window.addEventListener('mousemove', (e) => {
      this.targetX = e.clientX;
      this.targetY = e.clientY;
      this.isMouseOnScreen = true;
      if (this.spotlightEl) {
        this.spotlightEl.style.opacity = '0.75';
      }
    }, { passive: true });

    document.addEventListener('mouseenter', () => {
      this.isMouseOnScreen = true;
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      this.isMouseOnScreen = false;
      this.targetX = window.innerWidth / 2;
      this.targetY = window.innerHeight / 2;
      if (this.spotlightEl) {
        this.spotlightEl.style.opacity = '0.35';
      }
    }, { passive: true });

    // Pulso sutil de luz suave ao clicar
    window.addEventListener('click', (e) => {
      this.pulses.push({
        x: e.clientX,
        y: e.clientY,
        radius: 12,
        maxRadius: 160,
        alpha: 0.18,
        speed: 3.5
      });
    }, { passive: true });

    // Pausa e retoma ciclo de animação para economizar 100% de CPU/GPU em abas em segundo plano
    document.addEventListener('visibilitychange', () => {
      const wasActive = this.isTabActive;
      this.isTabActive = !document.hidden;
      if (this.isTabActive && !wasActive) {
        this.animate();
      } else if (!this.isTabActive && this.animFrameId) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = null;
      }
    });

    // Parallax 3D suave no Spotlight Banner (se existir)
    const spotlightBanner = document.getElementById('spotlight-banner');
    if (spotlightBanner) {
      spotlightBanner.addEventListener('mousemove', (e) => {
        const rect = spotlightBanner.getBoundingClientRect();
        const normX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const normY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;

        const backdrop = document.getElementById('spotlight-backdrop');
        const content = document.getElementById('spotlight-content');

        if (backdrop) {
          backdrop.style.transform = `scale(1.05) translate3d(${-normX * 12}px, ${-normY * 8}px, 0)`;
        }
        if (content) {
          content.style.transform = `translate3d(${normX * 6}px, ${normY * 4}px, 0)`;
        }
      }, { passive: true });

      spotlightBanner.addEventListener('mouseleave', () => {
        const backdrop = document.getElementById('spotlight-backdrop');
        const content = document.getElementById('spotlight-content');
        if (backdrop) backdrop.style.transform = 'scale(1) translate3d(0, 0, 0)';
        if (content) content.style.transform = 'translate3d(0, 0, 0)';
      }, { passive: true });
    }

    // Parallax 3D suave no Wallpaper da Landing Page (se existir)
    const backdropContainer = document.getElementById('backdrop-container');
    if (backdropContainer) {
      window.addEventListener('mousemove', (e) => {
        const normX = (e.clientX / window.innerWidth - 0.5) * 2;
        const normY = (e.clientY / window.innerHeight - 0.5) * 2;

        const activeSlide = backdropContainer.querySelector('.backdrop-slide.active');
        if (activeSlide) {
          activeSlide.style.transform = `scale(1.04) translate3d(${-normX * 10}px, ${-normY * 8}px, 0)`;
        }

        const heroCard = document.getElementById('current-movie-card');
        if (heroCard) {
          heroCard.style.transform = `perspective(1000px) rotateY(${normX * 3}deg) rotateX(${-normY * 3}deg) translateZ(8px)`;
        }
      }, { passive: true });
    }
  }

  animate() {
    if (!this.isTabActive) {
      this.animFrameId = null;
      return;
    }

    // Interpolação suave e orgânica para o holofote (cinematic damping)
    this.mouseX += (this.targetX - this.mouseX) * 0.075;
    this.mouseY += (this.targetY - this.mouseY) * 0.075;

    // Atualiza posição do holofote de estúdio suave
    if (this.spotlightEl) {
      this.spotlightEl.style.transform = `translate3d(${this.mouseX}px, ${this.mouseY}px, 0)`;
    }

    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);

      const mouseRepelRadius = 130;

      // 1. Atualizar e desenhar partículas (poeira estelar)
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        p.x += p.vx + Math.sin(p.pulsePhase * 0.4) * 0.12;
        p.y += p.vy;
        p.pulsePhase += p.pulseSpeed;

        // Efeito de respiração suave na opacidade
        const pulse = Math.sin(p.pulsePhase) * 0.5 + 0.5;
        const alpha = p.baseAlpha * (0.65 + pulse * 0.35);

        // Deslocamento sutil como brisa ao passar o mouse perto
        if (this.isMouseOnScreen) {
          const dxMouse = p.x - this.mouseX;
          const dyMouse = p.y - this.mouseY;
          const distMouse = Math.hypot(dxMouse, dyMouse);

          if (distMouse < mouseRepelRadius && distMouse > 0) {
            const force = (mouseRepelRadius - distMouse) / mouseRepelRadius;
            p.x += (dxMouse / distMouse) * force * 1.2;
            p.y += (dyMouse / distMouse) * force * 1.2;
          }
        }

        // Loop contínuo: quando sobe acima do topo, reaparece suavemente no fundo
        if (p.y < -15) {
          p.y = this.height + 10;
          p.x = Math.random() * this.width;
        } else if (p.y > this.height + 15) {
          p.y = -10;
        }
        if (p.x < -15) {
          p.x = this.width + 10;
        } else if (p.x > this.width + 15) {
          p.x = -10;
        }

        // Desenhar a micro-partícula com aura suave
        const { r, g, b } = p.color;
        this.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fill();
      }

      // 2. Linhas de constelação sutis (otimizado com distância ao quadrado para evitar Math.sqrt desnecessário)
      for (let i = 0; i < this.particles.length; i++) {
        const p1 = this.particles[i];
        for (let j = i + 1; j < this.particles.length; j++) {
          const p2 = this.particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < this.maxConnectDistSq) {
            const dist = Math.sqrt(distSq);
            // Opacidade baixíssima e elegante para não poluir
            const lineAlpha = (1 - dist / this.maxConnectDist) * 0.08;
            this.ctx.strokeStyle = `rgba(245, 158, 11, ${lineAlpha.toFixed(3)})`;
            this.ctx.lineWidth = 0.55;
            this.ctx.beginPath();
            this.ctx.moveTo(p1.x, p1.y);
            this.ctx.lineTo(p2.x, p2.y);
            this.ctx.stroke();
          }
        }
      }

      // 3. Ondas suaves de luz translúcida ao clicar
      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const pulse = this.pulses[i];
        pulse.radius += pulse.speed;
        pulse.alpha -= 0.005;

        if (pulse.alpha <= 0 || pulse.radius >= pulse.maxRadius) {
          this.pulses.splice(i, 1);
          continue;
        }

        this.ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.alpha.toFixed(3)})`;
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
        this.ctx.stroke();
      }
    }

    this.animFrameId = requestAnimationFrame(() => this.animate());
  }
}

// Inicializa automaticamente
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new InteractiveBackground());
  } else {
    new InteractiveBackground();
  }
}

export default InteractiveBackground;
