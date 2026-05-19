"use client";

import { useEffect, useRef } from "react";

type SignaturePadProps = {
  value: string;
  onChange: (value: string) => void;
};

export function SignaturePad({ value, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    context.lineWidth = 2.2;
    context.lineCap = "round";
    context.strokeStyle = "#201a17";
    context.fillStyle = "#fffdf9";
    context.fillRect(0, 0, canvas.width, canvas.height);

    if (value) {
      const image = new Image();
      image.onload = () =>
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.src = value;
    }
  }, [value]);

  function draw(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    context.lineTo(x, y);
    context.stroke();
  }

  function startStroke(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    drawingRef.current = true;
    context.beginPath();
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    context.moveTo(x, y);
  }

  function stopStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  }

  function clearSignature() {
    onChange("");
  }

  return (
    <div className="signature-pad">
      <canvas
        ref={canvasRef}
        className="signature-canvas"
        width={720}
        height={240}
        onMouseDown={(event) => startStroke(event.clientX, event.clientY)}
        onMouseMove={(event) =>
          drawingRef.current && draw(event.clientX, event.clientY)
        }
        onMouseUp={stopStroke}
        onMouseLeave={stopStroke}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) startStroke(touch.clientX, touch.clientY);
        }}
        onTouchMove={(event) => {
          const touch = event.touches[0];
          if (touch && drawingRef.current) draw(touch.clientX, touch.clientY);
        }}
        onTouchEnd={stopStroke}
      />
      <div className="hero-actions">
        <button
          aria-label="Clear signature"
          className="button button-secondary"
          type="button"
          onClick={clearSignature}
        >
          Clear signature
        </button>
      </div>
    </div>
  );
}
