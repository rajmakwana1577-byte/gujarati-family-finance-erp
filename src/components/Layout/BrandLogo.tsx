import React from 'react';

export const BrandLogo: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <img
    src="./icons/icon-192.png"
    alt="પરિવાર નાણાં વ્યવસ્થાપન"
    width={size}
    height={size}
    style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.24),
      objectFit: 'cover',
      flexShrink: 0,
      display: 'block',
    }}
  />
);
