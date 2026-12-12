"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useThemeTransition } from "@/hooks/use-theme-transition";

/**
 * BackgroundMotionCanvas
 * High-performance, ambient constellation mesh with optional video stream backdrop.
 * Designed for enterprise SaaS authentication showcases.
 */
const BackgroundMotionCanvas = memo(
  ({ videoUrl = null, isMotionActive = true }) => {
    const canvasRef = useRef(null);
    const videoRef = useRef(null);
    const [videoLoaded, setVideoLoaded] = useState(false);
    const [videoError, setVideoError] = useState(false);
    const { resolvedTheme } = useThemeTransition();

    // Ambient interactive canvas animation
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let animationFrameId;
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      let width = canvas.width;
      let height = canvas.height;

      const isDark = resolvedTheme === "dark";
      const particleColor = isDark
        ? "rgba(16, 185, 129, "
        : "rgba(13, 148, 136, ";
      const lineColor = isDark ? "rgba(52, 211, 153, " : "rgba(20, 184, 166, ";

      const particleCount = Math.floor((width * height) / 14000);
      const particles = [];

      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          radius: Math.random() * 1.8 + 0.8,
          alpha: Math.random() * 0.5 + 0.2,
        });
      }

      const mouse = { x: -1000, y: -1000, radius: 120 };

      const handleMouseMove = (e) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
      };

      const handleMouseLeave = () => {
        mouse.x = -1000;
        mouse.y = -1000;
      };

      window.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseleave", handleMouseLeave);

      const handleResize = () => {
        if (!canvas) return;
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
        width = canvas.width;
        height = canvas.height;
      };
      window.addEventListener("resize", handleResize);

      const render = () => {
        if (!isMotionActive) return;
        ctx.clearRect(0, 0, width, height);

        // Draw subtle grid overlay
        ctx.strokeStyle = isDark
          ? "rgba(255, 255, 255, 0.02)"
          : "rgba(0, 0, 0, 0.02)";
        ctx.lineWidth = 1;
        const gridSize = 48;
        for (let x = 0; x < width; x += gridSize) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = 0; y < height; y += gridSize) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        // Update & Draw particles
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          // Mouse interaction
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < mouse.radius) {
            const force = (mouse.radius - dist) / mouse.radius;
            p.x -= (dx / dist) * force * 1.5;
            p.y -= (dy / dist) * force * 1.5;
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `${particleColor}${p.alpha})`;
          ctx.fill();

          // Connect nearby particles
          for (let j = i + 1; j < particles.length; j++) {
            const p2 = particles[j];
            const distBetween = Math.hypot(p.x - p2.x, p.y - p2.y);
            if (distBetween < 95) {
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p2.x, p2.y);
              const lineAlpha = (1 - distBetween / 95) * (isDark ? 0.16 : 0.08);
              ctx.strokeStyle = `${lineColor}${lineAlpha})`;
              ctx.lineWidth = 0.8;
              ctx.stroke();
            }
          }
        }

        animationFrameId = requestAnimationFrame(render);
      };

      render();

      return () => {
        cancelAnimationFrame(animationFrameId);
        window.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseleave", handleMouseLeave);
        window.removeEventListener("resize", handleResize);
      };
    }, [resolvedTheme, isMotionActive]);

    return (
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
        {/* Background Video Layer (Optional / Ambient) */}
        {videoUrl && !videoError && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            onLoadedData={() => setVideoLoaded(true)}
            onError={() => setVideoError(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
              videoLoaded ? "opacity-25 dark:opacity-35" : "opacity-0"
            }`}
          >
            <source src={videoUrl} type="video/mp4" />
          </video>
        )}

        {/* Interactive Mesh Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block"
        />

        {/* Vignette & Radial Gradients */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-zinc-950/90 dark:to-zinc-950/95" />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent dark:from-zinc-950 dark:via-zinc-950/80" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>
    );
  },
);

BackgroundMotionCanvas.displayName = "BackgroundMotionCanvas";

export default BackgroundMotionCanvas;
