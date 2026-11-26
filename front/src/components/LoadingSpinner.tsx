import React from 'react';

interface LoadingSpinnerProps {
    message?: string;
    /** Ocupa a tela inteira (ex.: enquanto verifica a sessão). */
    fullScreen?: boolean;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message = 'Carregando…', fullScreen = false }) => (
    <div className={`loading-state${fullScreen ? ' loading-screen' : ''}`} role="status">
        <span className="spinner" aria-hidden="true"></span>
        {message}
    </div>
);

export default LoadingSpinner;
