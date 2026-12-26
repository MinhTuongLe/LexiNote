import React from 'react';
import './Confetti.css';

interface Particle {
  id: number;
  x: number;
  color: string;
  size: number;
  delay: number;
  duration: number;
}

const colors = ['#ff7675', '#74b9ff', '#55efc4', '#ffeaa7', '#a29bfe', '#fd79a8'];
const particles: Particle[] = Array.from({ length: 40 }).map((_, i) => ({
  id: i,
  x: (i * 37) % 100,
  color: colors[i % colors.length],
  size: (i % 5) * 2 + 6,
  delay: (i % 5) * 0.08,
  duration: 1.5 + (i % 6) * 0.25
}));

export const Confetti: React.FC = () => {
  return (
    <div className="confetti-container" aria-hidden="true">
      {particles.map((p) => (
        <div
          key={p.id}
          className="confetti-particle"
          style={{
            left: `${p.x}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            borderRadius: p.id % 2 === 0 ? '50%' : '3px',
            animation: `confetti-fall ${p.duration}s ease-in ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
};

export default Confetti;
