import React, { useState, useEffect, useRef } from 'react';

interface CountUpProps {
  end: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
  start?: number;
}

const CountUp: React.FC<CountUpProps> = ({ end, duration = 1000, decimals = 0, suffix = '', start = 0 }) => {
  const [count, setCount] = useState(start);
  const previousEnd = useRef(start);

  useEffect(() => {
    let startTimestamp: number | null = null;
    let rafId: number | null = null;
    const initialValue = previousEnd.current;
    const delta = end - initialValue;

    const step = (timestamp: number) => {
      if (startTimestamp === null) startTimestamp = timestamp;
      const progress = duration > 0 ? Math.min((timestamp - startTimestamp) / duration, 1) : 1;

      const currentCount = initialValue + progress * delta;
      setCount(currentCount);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        previousEnd.current = end;
        rafId = null;
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [end, duration]);

  return <span className="count-up-val">{count.toFixed(decimals)}{suffix}</span>;
};

export default CountUp;
