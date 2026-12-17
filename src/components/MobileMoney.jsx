import { useEffect, useState } from 'react';
import { ajouterOperationMM, lireOperationsMM, modifierStatutMM } from '../db/repository.js';

const formatMontant = (n) => `${new Intl.NumberFormat('fr-FR').format(n)} FCFA`;

export default function MobileMoney({ onRetour }) {
  const [operations, setOperations] = useState([]);
  const [vue, setVue] = useState('liste'); // liste | form
  const [rech, setRech] = useState('');
  const [popup, setPopup] = useState(null); // opération sélectionnée pour confirmation

  // Formulaire
  const [type, setType] = useState('depot');
  const [clientNom, setClientNom] = useState('');
  const [clientTel, setClientTel] = useState('');
  const [montant, setMontant] = useState('');
  const [frais, setFrais] = useState('');
  const [statutPaiement, setStatutPaiement] = useState('non_paye');
  const [photo, setPhoto] = useState(null); // base64 de la photo preuve
  const [message, setMessage] = useState('');
  const [enCours, setEnCours] = useState(false);

  async function charger() {
    const ops = await lireOperationsMM();
    setOperations(ops.sort((a, b) => new Date(b.dateHeure) - new Date(a.dateHeure)));
  }

  useEffect(() => { charger(); }, []);

  function nouveau() {
    setType('depot');
    setClientNom('');
    setClientTel('');
    setMontant('');
    setFrais('');
    setStatutPaiement('non_paye');
    setPhoto(null);
    setMessage('');
    setVue('form');
  }

  function capturePhoto(e) {
    const fichier = e.target.files[0];
    if (!fichier) return;
    // Redimensionner pour ne pas surcharger IndexedDB
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 800;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        setPhoto(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(fichier);
  }

  async function sauver(e) {
    e.preventDefault();
    if (!clientNom.trim()) return setMessage('Le nom du client est obligatoire.');
    const m = parseInt(montant) || 0;
    if (m <= 0) return setMessage('Le montant est obligatoire.');
    if (enCours) return;
    setEnCours(true);

    try {
      await ajouterOperationMM({
        type,
        clientNom: clientNom.trim(),
        clientTel: clientTel.trim(),
        montant: m,
        frais: parseInt(frais) || 0,
        statutPaiement,
        photo,
      });
      await charger();
      setVue('liste');
      setMessage('');
    } catch (err) {
      setMessage(err.message);
    }
    setEnCours(false);
  }

  function ouvrirPopup(op) {
    setPopup(op);
  }

  async function changerStatut(nouveauStatut) {
    if (!popup) return;
    if (popup.statutPaiement !== nouveauStatut) {
      await modifierStatutMM(popup.id, nouveauStatut);
      await charger();
    }
    setPopup(null);
  }

  const liste = rech
    ? operations.filter(o =>
        o.clientNom.toLowerCase().includes(rech.toLowerCase()) ||
        o.clientTel.includes(rech))
    : operations;

  if (vue === 'form') {
    return (
      <main>
        <div className="entete">
          <button className="secondaire petit" onClick={() => setVue('liste')}>← Retour</button>
          <h1>Nouvelle opération</h1>
        </div>

        <form className="bloc-edition" onSubmit={sauver}>
          <div className="onglets">
            <button type="button" className={type === 'depot' ? 'actif' : ''} onClick={() => setType('depot')}>📥 Dépôt</button>
            <button type="button" className={type === 'retrait' ? 'actif' : ''} onClick={() => setType('retrait')}>📤 Retrait</button>
          </div>

          <label>Nom du client *
            <input value={clientNom} onChange={e => setClientNom(e.target.value)} placeholder="Nom du client" />
          </label>
          <label>Numéro de téléphone
            <input type="tel" inputMode="tel" value={clientTel} onChange={e => setClientTel(e.target.value)} placeholder="Ex : 71832893" />
          </label>
          <label>Montant (FCFA) *
            <input type="number" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} placeholder="0" />
          </label>
          <label>Frais (FCFA)
            <input type="number" inputMode="numeric" value={frais} onChange={e => setFrais(e.target.value)} placeholder="0" />
          </label>

          {/* Photo preuve */}
          <label>📷 Photo preuve (optionnel)</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <label style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              padding: '12px 0', background: '#0f766e', color: '#fff', borderRadius: 10,
              fontWeight: 700, fontSize: 15, cursor: 'pointer',
            }}>
              📷 Prendre une photo
              <input type="file" accept="image/*" capture="environment" onChange={capturePhoto}
                style={{ display: 'none' }} />
            </label>
            <label style={{
              padding: '12px 16px', background: '#e0f2fe', borderRadius: 10,
              fontWeight: 700, fontSize: 15, cursor: 'pointer', color: '#1e40af',
            }}>
              🖼️
              <input type="file" accept="image/*" onChange={capturePhoto}
                style={{ display: 'none' }} />
            </label>
          </div>
          {photo && (
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <img src={photo} alt="Preuve" style={{ width: '100%', borderRadius: 10, border: '2px solid #0f766e' }} />
              <button type="button" onClick={() => setPhoto(null)} style={{
                position: 'absolute', top: 6, right: 6, background: '#dc2626', color: '#fff',
                border: 'none', borderRadius: '50%', width: 28, height: 28, fontWeight: 700, fontSize: 14,
                cursor: 'pointer',
              }}>✕</button>
            </div>
          )}

          <label>Statut du paiement</label>
          <div className="onglets">
            <button type="button" className={statutPaiement === 'paye' ? 'actif' : ''} onClick={() => setStatutPaiement('paye')}>✅ Payé</button>
            <button type="button" className={statutPaiement === 'non_paye' ? 'actif' : ''} onClick={() => setStatutPaiement('non_paye')}>❌ Non payé</button>
          </div>

          {message && <p className="erreur">{message}</p>}
          <button type="submit" disabled={enCours}>{enCours ? 'En cours…' : 'Enregistrer'}</button>
        </form>
      </main>
    );
  }

  return (
    <main>
      <div className="entete">
        <button className="secondaire petit" onClick={onRetour}>← Accueil</button>
        <h1>📱 Mobile Money</h1>
      </div>

      <button onClick={nouveau}>+ Nouvelle opération</button>

      <div className="bloc-recherche">
        <input value={rech} onChange={e => setRech(e.target.value)} placeholder="Rechercher un nom ou un numéro" />
      </div>

      <div className="tableau-titre">
        <h3>Liste des opérations</h3>
        <span>{liste.length}</span>
      </div>

      <div className="tr tr-tete">
        <span>CLIENT</span>
        <span>MONTANT</span>
        <span>TYPE</span>
        <span>DATE</span>
        <span></span>
      </div>

      {liste.length === 0 && <p className="info" style={{ textAlign: 'center' }}>Aucune opération Mobile Money.</p>}

      {liste.map(op => {
        const dt = new Date(op.dateHeure);
        const dateStr = dt.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const heureStr = dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const estPaye = op.statutPaiement === 'paye';

        return (
          <div className="tr" key={op.id} onClick={() => ouvrirPopup(op)}
            style={{ cursor: 'pointer', background: estPaye ? '#fff' : '#fefce8' }}>
            <div>
              <strong style={{ fontSize: 13 }}>{op.clientNom} {op.photo ? '📷' : ''}</strong>
              {op.clientTel && <div className="info" style={{ fontSize: 12 }}>{op.clientTel}</div>}
              {!estPaye && <div className="alerte-inactif">Non payé</div>}
            </div>
            <div>
              <span className="envoye">{formatMontant(op.montant)}</span>
              {op.frais > 0 && <div className="info" style={{ fontSize: 11 }}>Frais : {formatMontant(op.frais)}</div>}
            </div>
            <div>
              <span style={{ fontSize: 13, fontWeight: 600, color: op.type === 'depot' ? '#0f766e' : '#b45309' }}>
                {op.type === 'depot' ? '📥 Dépôt' : '📤 Retrait'}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 12 }}>{dateStr}</div>
              <div className="info" style={{ fontSize: 11 }}>{heureStr}</div>
            </div>
            <div className={`pastille ${estPaye ? 'vert' : 'rouge'}`}></div>
          </div>
        );
      })}

      {/* Popup de confirmation */}
      {popup && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1000,
        }} onClick={() => setPopup(null)}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: '85%',
            maxWidth: 340, boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 4px', fontSize: 16, textAlign: 'center' }}>{popup.clientNom}</h3>
            <p style={{ margin: '0 0 12px', fontSize: 14, color: '#666', textAlign: 'center' }}>
              {popup.type === 'depot' ? 'Dépôt' : 'Retrait'} — {formatMontant(popup.montant)}
            </p>
            {popup.photo && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, color: '#666', textAlign: 'center', margin: '0 0 6px' }}>📷 Photo preuve :</p>
                <img src={popup.photo} alt="Preuve" style={{
                  width: '100%', borderRadius: 10, border: '1px solid #e5e7eb',
                }} />
              </div>
            )}
            <p style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600, textAlign: 'center' }}>
              Changer le statut du paiement :
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => changerStatut('paye')} style={{
                flex: 1, padding: '14px 0', fontSize: 15, fontWeight: 700, borderRadius: 10,
                border: 'none', cursor: 'pointer',
                background: popup.statutPaiement === 'paye' ? '#0f766e' : '#d1fae5',
                color: popup.statutPaiement === 'paye' ? '#fff' : '#065f46',
              }}>✅ Payé</button>
              <button onClick={() => changerStatut('non_paye')} style={{
                flex: 1, padding: '14px 0', fontSize: 15, fontWeight: 700, borderRadius: 10,
                border: 'none', cursor: 'pointer',
                background: popup.statutPaiement === 'non_paye' ? '#dc2626' : '#fee2e2',
                color: popup.statutPaiement === 'non_paye' ? '#fff' : '#991b1b',
              }}>❌ Non payé</button>
            </div>
            <button onClick={() => setPopup(null)} style={{
              width: '100%', marginTop: 12, padding: '10px 0', fontSize: 14,
              background: '#f3f4f6', border: 'none', borderRadius: 10,
              color: '#666', cursor: 'pointer',
            }}>Annuler</button>
          </div>
        </div>
      )}
    </main>
  );
}
