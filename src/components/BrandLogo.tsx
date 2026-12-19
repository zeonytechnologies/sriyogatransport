import React from 'react';
import logoImg from '../assets/logo.png';

export const BrandLogo: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <img
    src={logoImg}
    alt="Sri Yoga Transport Logo"
    className={`object-contain ${className}`}
  />
);
