import React from 'react';

const Card = ({ title, value, description, children, className = '' }) => {
  return (
    <div className={`bg-white shadow-md rounded-lg p-6 ${className}`}>
      {title && <h3 className="text-lg font-semibold text-text-light mb-2">{title}</h3>}
      {value && <p className="text-3xl font-bold text-primary mb-2">{value}</p>}
      {description && <p className="text-sm text-text-light">{description}</p>}
      {children}
    </div>
  );
};

export default Card;
