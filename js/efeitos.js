// ============================================================
// EFEITOS & INTERATIVIDADE VISUAL
// ============================================================

const VisuaisModule = (() => {
  function init() {
    adicionarEfeitosBotoes();
    adicionarEfeitosCards();
    adicionarEfeitosInputs();
    adicionarParticulas();
  }

  // Efeito ripple em botões
  function adicionarEfeitosBotoes() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.style.position = "absolute";
      ripple.style.borderRadius = "50%";
      ripple.style.pointerEvents = "none";
      ripple.style.background = "rgba(255,255,255,0.6)";

      const size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = e.clientX - rect.left - size / 2 + "px";
      ripple.style.top = e.clientY - rect.top - size / 2 + "px";
      ripple.style.animation = "ripple 0.6s ease-out";

      btn.style.position = "relative";
      btn.appendChild(ripple);

      setTimeout(() => ripple.remove(), 600);
    });
  }

  // Cards levantam ao hover
  function adicionarEfeitosCards() {
    document.addEventListener("mouseover", (e) => {
      const card = e.target.closest(".glass.card");
      if (!card) return;
      card.style.transform = "translateY(-4px)";
      card.style.boxShadow = "0 12px 40px rgba(57,255,176,0.15)";
    });

    document.addEventListener("mouseout", (e) => {
      const card = e.target.closest(".glass.card");
      if (!card) return;
      card.style.transform = "translateY(0)";
      card.style.boxShadow = "0 4px 16px rgba(0,0,0,0.1)";
    });
  }

  // Inputs com glow ao focar
  function adicionarEfeitosInputs() {
    const inputs = document.querySelectorAll(".input");
    inputs.forEach((input) => {
      input.addEventListener("focus", () => {
        input.style.boxShadow = "0 0 20px rgba(57,255,176,0.3)";
        input.style.transform = "scale(1.01)";
      });

      input.addEventListener("blur", () => {
        input.style.boxShadow = "";
        input.style.transform = "scale(1)";
      });
    });
  }

  // Partículas ao escrever (Easter egg)
  function adicionarParticulas() {
    document.addEventListener("click", (e) => {
      const input = e.target.closest(".input");
      if (!input) return;

      const rect = input.getBoundingClientRect();
      for (let i = 0; i < 3; i++) {
        const particle = document.createElement("div");
        particle.style.position = "fixed";
        particle.style.pointerEvents = "none";
        particle.style.fontSize = "12px";
        particle.style.left = rect.left + Math.random() * rect.width + "px";
        particle.style.top = rect.top + "px";
        particle.style.color = "var(--green)";
        particle.style.fontWeight = "700";
        particle.textContent = "✓";
        particle.style.animation = "particleFloat 1s ease-out forwards";
        particle.style.opacity = "0";

        document.body.appendChild(particle);
        setTimeout(() => particle.remove(), 1000);
      }
    });
  }

  // Toast com animação melhorada
  window.showToastAnimado = function(msg, type = "success") {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.style.position = "fixed";
    toast.style.bottom = "20px";
    toast.style.right = "20px";
    toast.style.padding = "14px 20px";
    toast.style.borderRadius = "8px";
    toast.style.color = "#fff";
    toast.style.fontSize = "13px";
    toast.style.fontWeight = "600";
    toast.style.zIndex = "9999";
    toast.style.animation = "toastSlide 0.3s ease-out";
    toast.style.maxWidth = "300px";

    if (type === "success") {
      toast.style.background = "linear-gradient(135deg, var(--green), rgba(57,255,176,0.8))";
    } else if (type === "error") {
      toast.style.background = "linear-gradient(135deg, var(--red), rgba(255,93,122,0.8))";
    } else {
      toast.style.background = "linear-gradient(135deg, var(--blue), rgba(77,199,255,0.8))";
    }

    toast.textContent = msg;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = "fadeOut 0.3s ease-out forwards";
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  };

  // Hover effect em ícones
  function adicionarHoverIcons() {
    const icons = document.querySelectorAll(".icon-btn");
    icons.forEach((icon) => {
      icon.addEventListener("mouseenter", () => {
        icon.style.transform = "scale(1.15) rotate(5deg)";
        icon.style.color = "var(--green)";
      });

      icon.addEventListener("mouseleave", () => {
        icon.style.transform = "scale(1)";
        icon.style.color = "";
      });
    });
  }

  document.addEventListener("DOMContentLoaded", adicionarHoverIcons);
  document.addEventListener("DOMNodeInserted", adicionarHoverIcons);

  return { init };
})();

// Inicializar efeitos
VisuaisModule.init();

// Adicionar CSS para partículas
const style = document.createElement("style");
style.textContent = `
  @keyframes particleFloat {
    0% {
      opacity: 1;
      transform: translateY(0);
    }
    100% {
      opacity: 0;
      transform: translateY(-30px);
    }
  }

  @keyframes fadeOut {
    0% {
      opacity: 1;
      transform: translateX(0);
    }
    100% {
      opacity: 0;
      transform: translateX(400px);
    }
  }
`;
document.head.appendChild(style);
