import React, { useCallback, useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { pushAvailability, currentSubscription, subscribeToPush, unsubscribeFromPush } from '../lib/pushClient';
import '../css/questionDuJour.css';

const LETTERS = ['A', 'B', 'C'];
const STORAGE_KEY = 'questionDuJour';

// Ce que la personne a répondu aujourd'hui, gardé sur son appareil pour retrouver son résultat en rouvrant la page
const readStored = (date) => {
    try {
        const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
        return stored && stored.date === date ? stored : null;
    } catch (error) {
        return null;
    }
};
const writeStored = (value) => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
        // stockage indisponible : sans importance
    }
};

const formatDate = (date) =>
    new Date(`${date}T12:00:00`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' });

const MoreInfo = ({ link }) => (
    <a className="qdjMore" href={link} target="_blank" rel="noopener noreferrer">🔗 En savoir plus sur Wikipédia</a>
);

const QuestionDuJour = () => {
    const [question, setQuestion] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [slow, setSlow] = useState(false); // le serveur gratuit met parfois une minute à se réveiller
    const [answer, setAnswer] = useState(null); // { choice, result }
    const [busy, setBusy] = useState(false);
    const [archive, setArchive] = useState([]);
    const [pushState, setPushState] = useState('checking'); // checking | unsupported | ios-install | denied | ready | subscribed | working
    const [pushMessage, setPushMessage] = useState('');

    const loadQuestion = useCallback(() => {
        setLoadError(false);
        setQuestion(null);
        fetch('/api/question/today')
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error('erreur'))))
            .then((data) => {
                setQuestion(data);
                const stored = readStored(data.date);
                setAnswer(stored ? { choice: stored.choice, result: stored.result } : null);
            })
            .catch(() => setLoadError(true));
    }, []);

    useEffect(() => {
        window.scrollTo(0, 0);
        loadQuestion();
        const timer = setTimeout(() => setSlow(true), 4000);
        return () => clearTimeout(timer);
    }, [loadQuestion]);

    useEffect(() => {
        if (!question) return;
        fetch('/api/question/archive')
            .then((response) => (response.ok ? response.json() : []))
            .then((data) => setArchive(Array.isArray(data) ? data : []))
            .catch(() => setArchive([]));
    }, [question]);

    //-------------------- État des notifications sur cet appareil ------------------
    useEffect(() => {
        const availability = pushAvailability();
        if (availability !== 'ready') {
            setPushState(availability);
            return;
        }
        currentSubscription()
            .then((subscription) => setPushState(subscription && Notification.permission === 'granted' ? 'subscribed' : 'ready'))
            .catch(() => setPushState('ready'));
    }, []);

    const choose = async (choice) => {
        if (answer || busy || !question) return;
        setBusy(true);
        try {
            const response = await fetch('/api/question/answer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ choice, date: question.date }), // la date évite tout décalage si minuit passe pendant la lecture
            });
            if (!response.ok) throw new Error('erreur');
            const result = await response.json();
            setAnswer({ choice, result });
            writeStored({ date: question.date, choice, result });
        } catch (error) {
            setPushMessage('');
            setLoadError(true);
        }
        setBusy(false);
    };

    const enablePush = async () => {
        setPushState('working');
        setPushMessage('');
        try {
            await subscribeToPush();
            setPushState('subscribed');
        } catch (error) {
            if (error.message === 'permission-refusee') {
                setPushState(Notification.permission === 'denied' ? 'denied' : 'ready');
                setPushMessage("Tu n'as pas autorisé les notifications : rien ne sera envoyé.");
            } else {
                setPushState('ready');
                setPushMessage(error.message || "L'activation a échoué. Réessaie dans un instant.");
            }
        }
    };

    const disablePush = async () => {
        setPushState('working');
        try {
            await unsubscribeFromPush();
            setPushState('ready');
            setPushMessage('Notifications désactivées.');
        } catch (error) {
            setPushState('subscribed');
            setPushMessage('La désactivation a échoué. Réessaie dans un instant.');
        }
    };

    const optionClass = (index) => {
        if (!answer) return 'qdjOption';
        if (index === answer.result.answerIndex) return 'qdjOption qdjRight';
        if (index === answer.choice) return 'qdjOption qdjWrong';
        return 'qdjOption qdjDim';
    };

    return (
        <div id="mainPart" className="qdj">
            <Header />
            <main>
                <h1>Question du jour</h1>

                {!question && !loadError && (
                    <p>Chargement…{slow && " Le serveur se réveille, cela peut prendre jusqu'à une minute."}</p>
                )}
                {loadError && (
                    <p>La question n'a pas pu être chargée. <button type="button" className="qdjButton" onClick={loadQuestion}>Réessayer</button></p>
                )}

                {question && (
                    <section className="qdjCard">
                        <p className="qdjMeta">{formatDate(question.date)} · {question.category}</p>
                        <h2 className="qdjQuestion">{question.question}</h2>
                        <div className="qdjOptions" role="group" aria-label="Propositions de réponse">
                            {question.options.map((option, index) => (
                                <button key={option} type="button" className={optionClass(index)} disabled={Boolean(answer) || busy}
                                    onClick={() => choose(index)}>
                                    <span className="qdjLetter">{LETTERS[index]}</span>
                                    <span>{option}</span>
                                </button>
                            ))}
                        </div>
                        {answer && (
                            <div className="qdjResult" aria-live="polite">
                                <p className="qdjVerdict">
                                    {answer.result.correct
                                        ? 'Bravo, bonne réponse !'
                                        : `Raté ! La bonne réponse était : ${question.options[answer.result.answerIndex]}.`}
                                </p>
                                <p>{answer.result.explanation}</p>
                                <MoreInfo link={answer.result.link} />
                                <p className="qdjNext">Reviens demain pour une nouvelle question.</p>
                            </div>
                        )}
                    </section>
                )}

                <section className="qdjNotif">
                    <h2>Reçois la question chaque jour</h2>
                    {pushState === 'unsupported' && <p>Ton navigateur ne gère pas les notifications. Reviens simplement chaque jour sur cette page !</p>}
                    {pushState === 'ios-install' && (
                        <p>Sur iPhone et iPad, il faut d'abord ajouter ce site à l'écran d'accueil : touche le bouton Partager (le carré avec une flèche),
                            puis « Sur l'écran d'accueil ». Ouvre ensuite le site depuis sa nouvelle icône et reviens sur cette page. (iOS 16.4 ou plus récent.)</p>
                    )}
                    {pushState === 'denied' && (
                        <p>Les notifications sont bloquées pour ce site. Autorise-les dans les réglages de ton navigateur, puis recharge la page.</p>
                    )}
                    {(pushState === 'ready' || pushState === 'working') && (
                        <>
                            <p>Une notification te prévient dès que la question du jour est disponible.</p>
                            <button type="button" className="qdjButton" onClick={enablePush} disabled={pushState === 'working'}>
                                {pushState === 'working' ? 'Un instant…' : '🔔 Me prévenir chaque jour'}
                            </button>
                        </>
                    )}
                    {pushState === 'subscribed' && (
                        <>
                            <p>🔔 Les notifications sont activées sur cet appareil.</p>
                            <button type="button" className="qdjButton qdjSecondary" onClick={disablePush}>Me désabonner</button>
                        </>
                    )}
                    {pushMessage && <p className="qdjInfo" role="status">{pushMessage}</p>}
                    <p className="qdjPrivacy">Aucune adresse e-mail n'est demandée : seul un identifiant technique de ton navigateur est conservé,
                        et il est supprimé quand tu te désabonnes.</p>
                    <details className="qdjHelp">
                        <summary>Comment activer les notifications sur ton appareil ?</summary>

                        <h3>📱 iPhone et iPad (iOS 16.4 ou plus récent)</h3>
                        <p>Sur iPhone, les notifications ne fonctionnent que si le site est installé sur l'écran d'accueil.</p>
                        <ol>
                            <li>Ouvre ce site dans <b>Safari</b>.</li>
                            <li>Touche le bouton <b>Partager</b> (le carré avec une flèche vers le haut).</li>
                            <li>Fais défiler la liste et touche <b>« Sur l'écran d'accueil »</b>, puis <b>« Ajouter »</b>.</li>
                            <li>Quitte Safari et ouvre le site avec la <b>nouvelle icône</b> de ton écran d'accueil.</li>
                            <li>Va sur « Question du jour », touche <b>« Me prévenir chaque jour »</b> et choisis <b>« Autoriser »</b>.</li>
                        </ol>
                        <p>Si tu ne vois pas « Sur l'écran d'accueil », touche « Afficher plus » ou fais défiler le menu. Les libellés peuvent varier un peu selon la version d'iOS.</p>

                        <h3>🤖 Téléphone ou tablette Android</h3>
                        <ol>
                            <li>Ouvre ce site dans <b>Chrome</b> (ou Samsung Internet).</li>
                            <li>Touche <b>« Me prévenir chaque jour »</b> et choisis <b>« Autoriser »</b>.</li>
                        </ol>
                        <p>Il n'y a rien à installer. Si tu as refusé par erreur, touche le cadenas à gauche de l'adresse, ouvre les paramètres du site et autorise les notifications.</p>

                        <h3>💻 Ordinateur (Windows, Mac, Linux)</h3>
                        <ol>
                            <li>Utilise <b>Chrome, Edge, Firefox</b> ou <b>Safari</b> (macOS 13 ou plus récent).</li>
                            <li>Clique sur <b>« Me prévenir chaque jour »</b> et autorise dans la fenêtre qui s'affiche.</li>
                        </ol>
                        <p>Si aucune notification n'apparaît, vérifie dans les réglages de ton ordinateur que les notifications de ton navigateur sont autorisées, et que le mode « Ne pas déranger » (ou « Concentration » sur Mac) est désactivé.</p>

                        <h3>🛑 Pour arrêter</h3>
                        <p>Reviens sur cette page et touche <b>« Me désabonner »</b>. Tu peux aussi couper les notifications dans les paramètres du site, depuis ton navigateur.</p>

                        <p><i>Chaque appareil et chaque navigateur doivent être activés séparément : si tu utilises un téléphone et un ordinateur, répète la démarche sur les deux.</i></p>
                    </details>
                </section>

                {archive.length > 0 && (
                    <section className="qdjArchive">
                        <h2>Les jours précédents</h2>
                        {archive.map((item) => (
                            <details key={item.date}>
                                <summary><span className="qdjArchiveDate">{formatDate(item.date)}</span> {item.question}</summary>
                                <ul>
                                    {item.options.map((option, index) => (
                                        <li key={option} className={index === item.answerIndex ? 'qdjArchiveRight' : undefined}>
                                            {LETTERS[index]}. {option}{index === item.answerIndex ? ' ✔' : ''}
                                        </li>
                                    ))}
                                </ul>
                                <p>{item.explanation}</p>
                                <MoreInfo link={item.link} />
                            </details>
                        ))}
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );
};

export default QuestionDuJour;
