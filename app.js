require("dotenv").config();                       // Chargement du fichier .env

const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const app = express();

/* ===== CONFIGURATION EXPRESS ===== */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

/* ===== CONNEXION SQLITE ===== */
// En local : ./carrefour.db ; sur Render : on peut définir DB_PATH (ex. /var/data/carrefour.db)
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, process.env.DB_PATH)
  : path.join(__dirname, "carrefour.db");
console.log("Base SQLite :", dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error("Erreur connexion SQLite :", err.message);
  else console.log("Connexion SQLite réussie.");
});

/* ===== VALIDATION EAN-13 ===== */
function estEAN13Valide(code) {
  if (!/^\d{13}$/.test(code)) return false;
  let somme = 0;
  for (let i = 0; i < 12; i++) {
    const chiffre = Number(code[i]);
    somme += (i % 2 === 0) ? chiffre : chiffre * 3;
  }
  const cle = (10 - (somme % 10)) % 10;
  return cle === Number(code[12]);
}

/* ===== API : RECHERCHE D'UN ARTICLE ===== */
app.post("/api/article", (req, res) => {
  console.log("Requête reçue :", req.body);
  const codeBarre = req.body.codeBarre;

  if (!codeBarre) {
    return res.status(400).json({ message: "BAD_REQUEST", error: "Code-barres manquant." });
  }
  if (!estEAN13Valide(codeBarre)) {
    return res.status(400).json({ message: "INVALID_EAN13", error: "Code-barres EAN-13 invalide." });
  }

  const sql = `SELECT codeBarre, designation, prix FROM articles WHERE codeBarre = ?`;
  db.get(sql, [codeBarre], (err, row) => {
    if (err) {
      console.error("Erreur SQLite :", err.message);
      return res.status(500).json({ message: "DATABASE_ERROR", error: "Erreur lors de la recherche." });
    }
    if (!row) {
      return res.status(404).json({ message: "NOT_FOUND" });
    }
    console.log("Article trouvé :", row);
    res.json({ message: "OK", results: row });
  });
});

/* ===== ARRET PROPRE ===== */
function arreterServeur() {
  console.log("Arrêt du serveur...");
  server.close(() => {
    db.close((err) => {
      if (err) console.error("Erreur fermeture SQLite :", err.message);
      else console.log("Connexion SQLite fermée.");
      process.exit(0);
    });
  });
}

/* ===== LANCEMENT DU SERVEUR ===== */
const PORT = process.env.PORT || 8080;
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log("----------------------------------");
  console.log("Scanner EAN-13");
  console.log("Serveur Node.js démarré");
  console.log("Port :", PORT);
  console.log("Base SQLite :", dbPath);
  console.log("----------------------------------");
});

process.on("SIGINT", arreterServeur);
process.on("SIGTERM", arreterServeur);
