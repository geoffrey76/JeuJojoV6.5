import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
    DECOR_EVENT, SNOWFLAKES, isChristmasSeason, readDecorEnabled, saveDecorEnabled, snowAllowed,
} from '../lib/christmas';
import '../css/christmas.css';

// Savoir si la déco est activée, et se mettre à jour quand la personne clique sur le bouton du pied de page
function useDecorEnabled() {
    const [enabled, setEnabled] = useState(() => readDecorEnabled());
    useEffect(() => {
        const update = () => setEnabled(readDecorEnabled());
        window.addEventListener(DECOR_EVENT, update);
        return () => window.removeEventListener(DECOR_EVENT, update);
    }, []);
    return enabled;
}

// Guirlande et flocons : purement décoratifs, ils n'interceptent aucun clic
export const ChristmasDecor = () => {
    const enabled = useDecorEnabled();
    const { pathname } = useLocation();
    if (!enabled || !isChristmasSeason()) return null;
    return (
        <div className="xmasDecor" aria-hidden="true">
            <div className="xmasGarland" />
            {snowAllowed(pathname) && (
                <div className="xmasSnow">
                    {SNOWFLAKES.map((flake, index) => (
                        <span key={index} style={{
                            left: `${flake.left}%`,
                            width: flake.size,
                            height: flake.size,
                            opacity: flake.opacity,
                            animationDuration: `${flake.duration}s`,
                            animationDelay: `${flake.delay}s`,
                            '--drift': `${flake.drift}px`,
                        }} />
                    ))}
                </div>
            )}
        </div>
    );
};

// Petit bouton du pied de page pour retirer la déco (visible seulement pendant la période des fêtes)
export const DecorToggle = () => {
    const enabled = useDecorEnabled();
    if (!isChristmasSeason()) return null;
    const toggle = () => {
        saveDecorEnabled(!enabled);
        window.dispatchEvent(new Event(DECOR_EVENT));
    };
    return (
        <button type="button" className="xmasToggle" aria-pressed={enabled} onClick={toggle}>
            🎄 Déco : {enabled ? 'oui' : 'non'}
        </button>
    );
};
