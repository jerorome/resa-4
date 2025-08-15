
import { useState, useEffect } from "react";
import { motion } from "framer-motion";

const slotsPerHour = 4;
const hours = Array.from({ length: 24 }, (_, i) => i);
const PARTY_DURATION = 15 * 60;

const AVATARS = [
  "👨‍🦱", "👩‍🦰", "🧔", "👩‍🎤", "🧑‍💻", "🧑‍🚀", "🧑‍🎨"
];

const BIN_ID = "689f07b343b1c97be91ee34c";
const API_KEY = "$2a$10$0DS7zEgFMQ6j4Hln.oEHz.0DPGkaKjsxLIewfE6Vpjh9WzuyDO52W";
const HEADERS = {
  "Content-Type": "application/json",
  "X-Master-Key": API_KEY
};
const ENDPOINT = `https://api.jsonbin.io/v3/b/${BIN_ID}`;

export default function BilliardBooking() {
  const [date, setDate] = useState(new Date());
  const [bookings, setBookings] = useState({});
  const [names, setNames] = useState(["", "", "", ""]);
  const [avatars, setAvatars] = useState([0, 1, 2, 3]);
  const [results, setResults] = useState(["", "", "", ""]);
  const [scores, setScores] = useState([]);
  const [knownPlayers, setKnownPlayers] = useState([]);
  const [timer, setTimer] = useState(PARTY_DURATION);
  const [running, setRunning] = useState(false);
  const [animateEnd, setAnimateEnd] = useState(false);

  const fetchData = async () => {
    const res = await fetch(`${ENDPOINT}/latest`, { headers: HEADERS });
    const json = await res.json();
    setScores(json.record.scores || []);
    setBookings(json.record.bookings || {});
  };

  const saveData = async (updatedScores, updatedBookings) => {
    await fetch(ENDPOINT, {
      method: "PUT",
      headers: HEADERS,
      body: JSON.stringify({
        scores: updatedScores,
        bookings: updatedBookings
      })
    });
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const uniqueNames = Array.from(
      new Set(scores.map((s) => s.name).filter(Boolean))
    );
    setKnownPlayers(uniqueNames);
  }, [scores]);

  useEffect(() => {
    let interval;
    if (running && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    } else if (timer === 0 && running) {
      finishGame();
    }
    return () => clearInterval(interval);
  }, [running, timer]);

  const getKey = (date: Date) => date.toDateString();
  const currentKey = getKey(date);

  const bookSlot = async (time: string) => {
    const filled = names.filter((n) => n.trim()).join(", ");
    if (!filled) return;
    const currentBookings = bookings[currentKey] || [];
    if (!currentBookings.find((b) => b.time === time)) {
      const updated = {
        ...bookings,
        [currentKey]: [...currentBookings, { time, name: filled }],
      };
      setBookings(updated);
      await saveData(scores, updated);
    }
  };

  const startGame = () => {
    setTimer(PARTY_DURATION);
    setRunning(true);
    setAnimateEnd(false);
  };

  const finishGame = () => {
    setRunning(false);
    setAnimateEnd(true);
  };

  const deleteScore = async (indexToDelete) => {
    const updatedScores = scores.filter((_, i) => i !== indexToDelete);
    setScores(updatedScores);
    await saveData(updatedScores, bookings);
  };

  const validateScores = async () => {
    const now = new Date().toLocaleDateString("fr-FR");
    const newEntries = names.map((name, i) => {
      return name.trim() && results[i]
        ? {
            name,
            result: results[i],
            date: now,
            avatar: AVATARS[avatars[i] % AVATARS.length]
          }
        : null;
    }).filter(Boolean);
    const updatedScores = [...scores, ...newEntries];
    setScores(updatedScores);
    setResults(["", "", "", ""]);
    await saveData(updatedScores, bookings);
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const winCounts: Record<string, { win: number; lose: number }> = scores.reduce((acc, { name, result }) => {
    if (!name || !result) return acc;
    if (!acc[name]) acc[name] = { win: 0, lose: 0 };
    if (result === "Gagné") acc[name].win++;
    if (result === "Perdu") acc[name].lose++;
    return acc;
  }, {});

  const sortedRanking = Object.entries(winCounts)
    .sort(([, a], [, b]) => b.win - a.win)
    .map(([name, { win, lose }], index) => ({ name, win, lose, rank: index + 1 }));

  return (
    <div style={{ padding: 20, fontFamily: "sans-serif" }}>
      <h1>Réservation Billard - {date.toLocaleDateString()}</h1>
      <div style={{ marginBottom: 20 }}>
        {hours.map((hour) => (
          <div key={hour}>
            {[...Array(slotsPerHour)].map((_, i) => {
              const time = `${hour.toString().padStart(2, "0")}:${(i * 15).toString().padStart(2, "0")}`;
              const isBooked = bookings[currentKey]?.some((b) => b.time === time);
              return (
                <button key={i} disabled={isBooked} onClick={() => bookSlot(time)} style={{ margin: 4 }}>
                  {time} {isBooked ? "(Réservé)" : ""}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <h2>Nouvelle partie</h2>
      {names.map((name, i) => (
        <div key={i} style={{ marginBottom: 8 }}>
          <select
            value={name}
            onChange={(e) => {
              const val = e.target.value;
              const newNames = [...names];
              newNames[i] = val === "__new__" ? prompt("Nom du nouveau joueur :") || "" : val;
              setNames(newNames);
            }}
          >
            <option value="">Choisir un joueur</option>
            {knownPlayers.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
            <option value="__new__">➕ Ajouter un joueur</option>
          </select>
          <select value={results[i]} onChange={(e) => {
            const newResults = [...results];
            newResults[i] = e.target.value;
            setResults(newResults);
          }}>
            <option value="">Résultat</option>
            <option value="Gagné">Gagné</option>
            <option value="Perdu">Perdu</option>
          </select>
        </div>
      ))}

      <div style={{ margin: '20px 0' }}>
        <button onClick={startGame}>Lancer la partie</button>
        <button onClick={finishGame}>Fin de partie</button>
        <button onClick={validateScores}>Valider les scores</button>
      </div>

      {running && (
        <div>
          <h2>Temps restant : {formatTime(timer)}</h2>
        </div>
      )}

      <h2>Historique des parties</h2>
      <ul>
        {scores.map((s, i) => (
          <li key={i}>
            {s.avatar} {s.name} a {s.result} le {s.date}
            <button onClick={() => deleteScore(i)} style={{ marginLeft: 10, color: 'red' }}>
              Supprimer
            </button>
          </li>
        ))}
      </ul>

      <h2>Classement</h2>
      <ol>
        {sortedRanking.map((p) => (
          <li key={p.name}>{p.name} - {p.win} victoires / {p.lose} défaites</li>
        ))}
      </ol>
    </div>
  );
}
