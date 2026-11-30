import { ORANGE } from "../constants/theme.js";
import { CONTACT_EMAIL } from "../constants/contact.js";
import { scrollTopOnMount } from "../lib/dom.js";

// ─── MENTIONS LÉGALES & CONDITIONS D'UTILISATION ─────────────────────────────
// Textes de base. Pour une exploitation commerciale, les faire relire par un professionnel
// et compléter l'identité de l'éditeur (nom, adresse, SIRET).

const LAST_UPDATE = "30 novembre 2026";

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: 26 }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: "#fff", margin: "0 0 10px" }}>{title}</h2>
      <div style={{ fontSize: 13, color: "#aaa", lineHeight: 1.65 }}>{children}</div>
    </section>
  );
}
const li = { marginBottom: 6 };
const b = { color: "#ddd" };
const link = { color: ORANGE };

function Contact() {
  return CONTACT_EMAIL
    ? <a href={`mailto:${CONTACT_EMAIL}`} style={link}>{CONTACT_EMAIL}</a>
    : <span>adresse à venir</span>;
}

function LegalLayout({ title, onClose, children }) {
  return (
    <div ref={scrollTopOnMount} style={{ position: "fixed", inset: 0, zIndex: 100001, background: "#080808", overflowY: "auto", maxWidth: 440, margin: "0 auto", fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      <div style={{ position: "sticky", top: 0, background: "#080808", padding: "52px 20px 16px", display: "flex", alignItems: "center", gap: 14, borderBottom: "1px solid #111", zIndex: 1 }}>
        <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", color: "#888", fontSize: 22, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif" }}>{title}</div>
          <div style={{ fontSize: 11, color: "#939393", marginTop: 2 }}>Mise à jour : {LAST_UPDATE}</div>
        </div>
      </div>
      <div style={{ padding: "22px 20px 80px" }}>{children}</div>
    </div>
  );
}

export function LegalNoticePage({ onClose }) {
  return (
    <LegalLayout title="Mentions légales" onClose={onClose}>
      <Section title="Éditeur">
        SeriesBoxd est un projet édité à titre non professionnel par un particulier, qui a communiqué son
        identité à l'hébergeur conformément à l'article 6 de la loi n° 2004-575 du 21 juin 2004 (LCEN).
        <p style={{ margin: "8px 0 0" }}>Contact : <Contact /></p>
      </Section>

      <Section title="Hébergement">
        <ul style={{ paddingLeft: 18, margin: 0 }}>
          <li style={li}><b style={b}>Application</b> : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com).</li>
          <li style={li}><b style={b}>Comptes et données</b> : Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513 (supabase.com).</li>
        </ul>
      </Section>

      <Section title="Données des séries">
        Les informations sur les séries (titres, résumés, affiches, casting, épisodes) proviennent de
        TMDB (The Movie Database, themoviedb.org). Ce produit utilise l'API TMDB mais n'est ni approuvé
        ni certifié par TMDB. Les plateformes de visionnage (« Disponible sur ») sont fournies par
        JustWatch (justwatch.com), par l'intermédiaire de TMDB.
      </Section>

      <Section title="Propriété intellectuelle">
        Les affiches, images et marques des séries appartiennent à leurs ayants droit respectifs ; elles sont
        affichées à titre d'illustration via TMDB. Les critiques, commentaires et listes appartiennent à leurs
        auteurs, qui accordent à SeriesBoxd le droit de les afficher dans l'app (voir les Conditions d'utilisation).
      </Section>

      <Section title="Données personnelles">
        Voir la page « Confidentialité ».
      </Section>
    </LegalLayout>
  );
}

export function TermsPage({ onClose }) {
  return (
    <LegalLayout title="Conditions d'utilisation" onClose={onClose}>
      <Section title="En bref">
        SeriesBoxd te permet de suivre tes séries, de les noter, d'écrire des critiques et de suivre tes amis.
        En créant un compte, tu acceptes ces conditions. Elles peuvent évoluer : en cas de changement important,
        tu en seras informé dans l'app.
      </Section>

      <Section title="Ton compte">
        <ul style={{ paddingLeft: 18, margin: 0 }}>
          <li style={li}>Un compte par personne, avec une adresse e-mail valide.</li>
          <li style={li}>Tu es responsable de ton mot de passe et de ce qui est fait avec ton compte.</li>
          <li style={li}>Tu peux supprimer ton compte et toutes tes données à tout moment : Paramètres → « Supprimer mon compte ».</li>
        </ul>
      </Section>

      <Section title="Ce que tu publies">
        <p style={{ margin: "0 0 8px" }}>
          Ton profil, tes critiques, tes commentaires et tes listes peuvent être vus par les autres utilisateurs.
          Tu restes l'auteur de ce que tu publies et tu en es responsable ; tu autorises SeriesBoxd à l'afficher dans l'app.
        </p>
        <b style={b}>Sont interdits :</b>
        <ul style={{ paddingLeft: 18, margin: "6px 0 0" }}>
          <li style={li}>les propos injurieux, haineux, discriminatoires, menaçants ou harcelants ;</li>
          <li style={li}>les contenus illégaux, violents ou à caractère sexuel ;</li>
          <li style={li}>les informations personnelles sur autrui ;</li>
          <li style={li}>la publicité, le spam et les liens trompeurs ;</li>
          <li style={li}>l'usurpation de l'identité d'une autre personne.</li>
        </ul>
        <p style={{ margin: "8px 0 0" }}>
          Merci de signaler les révélations importantes (« spoilers ») au début de tes critiques.
        </p>
      </Section>

      <Section title="Modération">
        SeriesBoxd peut retirer un contenu qui ne respecte pas ces règles et, en cas d'abus grave ou répété,
        suspendre ou supprimer le compte concerné. Pour signaler un contenu : <Contact />.
      </Section>

      <Section title="Informations sur les séries">
        Les informations sur les séries viennent de TMDB et les plateformes de visionnage de JustWatch.
        Elles sont fournies telles quelles : elles peuvent être incomplètes, inexactes ou changer.
      </Section>

      <Section title="Disponibilité">
        L'app est fournie gratuitement, sans garantie de disponibilité permanente. Elle peut évoluer,
        être interrompue pour maintenance ou fermer ; dans ce cas, tu pourras récupérer tes données
        (Paramètres → « Télécharger mes données »).
      </Section>

      <Section title="Responsabilité">
        SeriesBoxd ne peut être tenu responsable des contenus publiés par les utilisateurs, ni d'une perte de
        données due à un usage anormal de l'app. Pense à télécharger tes données de temps en temps.
      </Section>

      <Section title="Droit applicable">
        Ces conditions sont régies par le droit français. En cas de désaccord, une solution amiable sera
        recherchée en priorité. Contact : <Contact />.
      </Section>
    </LegalLayout>
  );
}
