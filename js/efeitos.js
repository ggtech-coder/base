// ============================================================
// SISTEMA DE EFEITOS VISUAIS PREMIUM
// ============================================================

const EfeitosModule = (() => {
  
  // ========== 1. CURSOR COM TRAIL ==========
  function initCursorTrail() {
    const trail = document.createElement("div");
    trail.id = "cursorTrail";
    trail.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 10000;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: radial-gradient(circle, var(--green), transparent);
      box-shadow: 0 0 20px var(--green);
    `;
    document.body.appendChild(trail);

    let mouseX = 0, mouseY = 0;
    let trailX = 0, trailY = 0;

    document.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    setInterval(() => {
      trailX += (mouseX - trailX) * 0.3;
      trailY += (mouseY - trailY) * 0.3;
      trail.style.left = trailX - 5 + "px";
      trail.style.top = trailY - 5 + "px";
    }, 16);
  }

  // ========== 2. PARTÍCULAS FLUTUANTES GLOBAIS ==========
  function initParticlesBackground() {
    const container = document.createElement("div");
    container.id="particlesContainer";
    container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 1;
    `;
    document.body.appendChild(container);

    for (let i = 0; i < 15; i++) {
      const particle = document.createElement("div");
      particle.style.cssText = `
        position: absolute;
        width: ${Math.random() * 4 + 2}px;
        height: ${Math.random() * 4 + 2}px;
        background: var(--green);
        border-radius: 50%;
        opacity: ${Math.random() * 0.3 + 0.1};
        left: ${Math.random() * 100}%;
        top: ${Math.random() * 100}%;
        animation: floatParticle ${Math.random() * 15 + 10}s infinite linear;
        box-shadow: 0 0 ${Math.random() * 10 + 5}px var(--green);
      `;
      container.appendChild(particle);
    }
  }

  // ========== 3. CLIQUES COM EXPLOSÃO ==========
  function initClickExplosion() {
    document.addEventListener("click", (e) => {
      const explosion = document.createElement("div");
      explosion.style.cssText = `
        position: fixed;
        left: ${e.clientX}px;
        top: ${e.clientY}px;
        pointer-events: none;
        z-index: 9999;
      `;

      for (let i = 0; i < 8; i++) {
        const particle = document.createElement("div");
        const angle = (i / 8) * Math.PI * 2;
        const velocity = Math.random() * 5 + 3;
        const x = Math.cos(angle) * velocity;
        const y = Math.sin(angle) * velocity;

        particle.style.cssText = `
          position: absolute;
          width: 6px;
          height: 6px;
          background: var(--green);
          border-radius: 50%;
          box-shadow: 0 0 10px var(--green);
          animation: explode 0.8s ease-out forwards;
          --tx: ${x * 50}px;
          --ty: ${y * 50}px;
        `;
        explosion.appendChild(particle);
      }

      document.body.appendChild(explosion);
      setTimeout(() => explosion.remove(), 800);
    });
  }

  // ========== 4. ANIMAÇÕES DE ENTRADA PARA ELEMENTOS ==========
  function initElementAnimations() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.style.animation = "slideInUp 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)";
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    document.addEventListener("DOMNodeInserted", () => {
      document.querySelectorAll(".card, .glass, .alert-item").forEach((el) => {
        if (!el.dataset.animated) {
          el.dataset.animated = "true";
          observer.observe(el);
        }
      });
    });
  }

  // ========== 5. HOVER EFFECTS AGRESSIVOS ==========
  function initHoverEffects() {
    document.addEventListener("mouseover", (e) => {
      // Tabelas
      const tr = e.target.closest("table tbody tr");
      if (tr) {
        tr.style.transform = "scale(1.02) translateX(4px)";
        tr.style.background = "rgba(57,255,176,0.15)";
        tr.style.transition = "all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)";
        tr.style.boxShadow = "0 4px 16px rgba(57,255,176,0.2)";
        return;
      }

      // Cards
      const card = e.target.closest(".glass.card");
      if (card) {
        card.style.transform = "translateY(-8px) scale(1.01)";
        card.style.boxShadow = "0 20px 50px rgba(57,255,176,0.2)";
        card.style.transition = "all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)";
        return;
      }

      // Badges
      const badge = e.target.closest(".badge");
      if (badge) {
        badge.style.transform = "scale(1.15)";
        badge.style.boxShadow = "0 0 20px rgba(57,255,176,0.5)";
        badge.style.transition = "all 0.2s ease";
        return;
      }

      // Inputs
      const input = e.target.closest(".input");
      if (input && !input.matches(":focus")) {
        input.style.borderColor = "var(--green)";
        input.style.boxShadow = "0 0 15px rgba(57,255,176,0.2)";
        input.style.transition = "all 0.2s ease";
      }
    });

    document.addEventListener("mouseout", (e) => {
      const tr = e.target.closest("table tbody tr");
      if (tr) {
        tr.style.transform = "";
        tr.style.background = "";
        tr.style.boxShadow = "";
      }

      const card = e.target.closest(".glass.card");
      if (card) {
        card.style.transform = "";
        card.style.boxShadow = "";
      }

      const badge = e.target.closest(".badge");
      if (badge) {
        badge.style.transform = "";
        badge.style.boxShadow = "";
      }

      const input = e.target.closest(".input");
      if (input && !input.matches(":focus")) {
        input.style.borderColor = "";
        input.style.boxShadow = "";
      }
    });
  }

  // ========== 6. BOTÕES COM EFEITOS ÉPICOS ==========
  function initButtonEffects() {
    document.addEventListener("mouseover", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn || btn.disabled) return;

      btn.style.transform = "translateY(-3px)";
      btn.style.boxShadow = "0 16px 32px rgba(57,255,176,0.4)";
      btn.style.transition = "all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)";

      // Glow adicional
      if (!btn.dataset.glow) {
        const glow = document.createElement("div");
        glow.style.cssText = `
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: radial-gradient(circle, var(--green), transparent);
          opacity: 0;
          border-radius: inherit;
          pointer-events: none;
          animation: glowPulse 1s ease-in-out infinite;
        `;
        btn.style.position = "relative";
        btn.appendChild(glow);
        btn.dataset.glow = "true";
      }
    });

    document.addEventListener("mouseout", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn) return;
      btn.style.transform = "";
      btn.style.boxShadow = "";
    });

    document.addEventListener("mousedown", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn || btn.disabled) return;
      btn.style.transform = "scale(0.95)";
    });

    document.addEventListener("mouseup", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn) return;
      btn.style.transform = "scale(1)";
    });
  }

  // ========== 7. ICON BUTTONS COM ROTAÇÃO ==========
  function initIconButtonEffects() {
    document.addEventListener("mouseover", (e) => {
      const icon = e.target.closest(".icon-btn");
      if (!icon) return;
      icon.style.transform = "scale(1.25) rotate(15deg)";
      icon.style.color = "var(--green)";
      icon.style.transition = "all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)";
      icon.style.textShadow = "0 0 15px var(--green)";
    });

    document.addEventListener("mouseout", (e) => {
      const icon = e.target.closest(".icon-btn");
      if (!icon) return;
      icon.style.transform = "";
      icon.style.color = "";
      icon.style.textShadow = "";
    });
  }

  // ========== 8. MODAIS COM EXPLOSÃO ==========
  function initModalEffects() {
    const originalOpenModal = window.openModal;
    window.openModal = function(content) {
      originalOpenModal(content);
      const modal = document.querySelector(".modal");
      if (modal) {
        modal.style.animation = "modalExplode 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)";
      }
    };

    window.closeModalAnimado = function() {
      const modal = document.querySelector(".modal");
      if (modal) {
        modal.style.animation = "modalImplode 0.3s ease-in forwards";
        setTimeout(() => closeModal(), 300);
      } else {
        closeModal();
      }
    };
  }

  // ========== 9. TOASTS COM ESTILO ==========
  function initToastEffects() {
    const originalToast = window.showToast;
    window.showToast = function(msg, type = "success") {
      const toast = document.createElement("div");
      toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 16px 24px;
        border-radius: 12px;
        color: #fff;
        font-weight: 700;
        z-index: 9998;
        max-width: 350px;
        backdrop-filter: blur(10px);
        animation: toastBounce 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
      `;

      if (type === "success") {
        toast.style.background = "linear-gradient(135deg, var(--green) 0%, rgba(57,255,176,0.7) 100%)";
        toast.textContent = "✓ " + msg;
      } else if (type === "error") {
        toast.style.background = "linear-gradient(135deg, var(--red) 0%, rgba(255,93,122,0.7) 100%)";
        toast.textContent = "✗ " + msg;
      } else {
        toast.style.background = "linear-gradient(135deg, var(--blue) 0%, rgba(77,199,255,0.7) 100%)";
        toast.textContent = "ℹ " + msg;
      }

      document.body.appendChild(toast);

      setTimeout(() => {
        toast.style.animation = "toastFadeOut 0.4s ease-out forwards";
        setTimeout(() => toast.remove(), 400);
      }, 3000);
    };
  }

  // ========== 10. ANIMAÇÃO DE TABELAS ==========
  function initTableAnimations() {
    const observer = new MutationObserver(() => {
      document.querySelectorAll(".data-table tbody tr").forEach((tr, idx) => {
        if (!tr.dataset.animated) {
          tr.dataset.animated = "true";
          tr.style.animation = `tableRowFade 0.4s ease-out ${idx * 0.05}s backwards`;
        }
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ========== 11. EFEITO SHIMMER PARA LOADING ==========
  function createShimmerLoader() {
    window.criarShimmer = function(parent) {
      const shimmer = document.createElement("div");
      shimmer.style.cssText = `
        background: linear-gradient(
          90deg,
          rgba(255,255,255,0) 0%,
          rgba(255,255,255,0.1) 50%,
          rgba(255,255,255,0) 100%
        );
        background-size: 200% 100%;
        animation: shimmer 2s infinite;
      `;
      parent.appendChild(shimmer);
    };
  }

  // ========== 12. FILTROS VISUAL EFFECTS ==========
  function initFilterEffects() {
    document.addEventListener("change", (e) => {
      const select = e.target.closest("select");
      if (!select) return;

      select.style.background = "rgba(57,255,176,0.1)";
      select.style.borderColor = "var(--green)";
      select.style.transform = "scale(1.02)";
      select.style.transition = "all 0.3s ease";

      setTimeout(() => {
        select.style.background = "";
        select.style.borderColor = "";
        select.style.transform = "";
      }, 500);
    });
  }

  // ========== 13. SEÇÃO DE TRANSIÇÃO ==========
  function initSectionTransitions() {
    const originalGoToSection = window.goToSection;
    window.goToSection = function(id) {
      const currentSection = document.querySelector("section.active");
      if (currentSection) {
        currentSection.style.animation = "sectionFadeOut 0.3s ease-out forwards";
      }

      setTimeout(() => {
        originalGoToSection(id);
        const newSection = document.getElementById("sec-" + id);
        if (newSection) {
          newSection.style.animation = "sectionFadeIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)";
        }
      }, 300);
    };
  }

  // ========== 14. INICIALIZAR TUDO ==========
  function init() {
    addAnimationStyles();
    initCursorTrail();
    initParticlesBackground();
    initClickExplosion();
    initElementAnimations();
    initHoverEffects();
    initButtonEffects();
    initIconButtonEffects();
    initModalEffects();
    initToastEffects();
    initTableAnimations();
    createShimmerLoader();
    initFilterEffects();
    initSectionTransitions();
  }

  // ========== CSS ANIMAÇÕES ==========
  function addAnimationStyles() {
    const style = document.createElement("style");
    style.textContent = `
      @keyframes floatParticle {
        0% { transform: translateY(0) translateX(0); }
        100% { transform: translateY(-100vh) translateX(100px); }
      }

      @keyframes explode {
        0% {
          opacity: 1;
          transform: translate(0, 0) scale(1);
        }
        100% {
          opacity: 0;
          transform: translate(var(--tx), var(--ty)) scale(0);
        }
      }

      @keyframes slideInUp {
        0% {
          opacity: 0;
          transform: translateY(30px);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @keyframes glowPulse {
        0%, 100% { opacity: 0; }
        50% { opacity: 0.3; }
      }

      @keyframes modalExplode {
        0% {
          opacity: 0;
          transform: scale(0.3) rotate(-10deg);
        }
        100% {
          opacity: 1;
          transform: scale(1) rotate(0);
        }
      }

      @keyframes modalImplode {
        0% {
          opacity: 1;
          transform: scale(1);
        }
        100% {
          opacity: 0;
          transform: scale(0.1);
        }
      }

      @keyframes toastBounce {
        0% {
          transform: translateX(400px) scale(0.8);
          opacity: 0;
        }
        100% {
          transform: translateX(0) scale(1);
          opacity: 1;
        }
      }

      @keyframes toastFadeOut {
        0% {
          transform: translateX(0) scale(1);
          opacity: 1;
        }
        100% {
          transform: translateX(400px) scale(0.8);
          opacity: 0;
        }
      }

      @keyframes tableRowFade {
        0% {
          opacity: 0;
          transform: translateX(-20px);
        }
        100% {
          opacity: 1;
          transform: translateX(0);
        }
      }

      @keyframes shimmer {
        0% { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }

      @keyframes sectionFadeOut {
        0% { opacity: 1; transform: translateX(0); }
        100% { opacity: 0; transform: translateX(-50px); }
      }

      @keyframes sectionFadeIn {
        0% { opacity: 0; transform: translateX(50px); }
        100% { opacity: 1; transform: translateX(0); }
      }

      * {
        transition: background-color 0.3s ease, border-color 0.3s ease;
      }

      .btn {
        position: relative;
        overflow: hidden;
      }

      .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
    `;
    document.head.appendChild(style);
  }

  return { init };
})();

// Inicializar quando DOM estiver pronto
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => EfeitosModule.init());
} else {
  EfeitosModule.init();
}
