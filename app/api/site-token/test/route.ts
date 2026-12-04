export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";

// POST /api/site-token/test  { token }
// Teste le jeton du site original (darkvpn.vercel.app), SANS le stocker
// et SANS jamais le renvoyer (ni en clair, ni masqué) : la réponse ne
// contient que le statut et un message, jamais le jeton lui-même.
// Limite honnête : le propriétaire du site original n'a pas encore
// expliqué comment son jeton se vérifie (pas d'API publique connue).
// Ce test vérifie donc seulement que le site répond et accepte (ou non)
// le jeton en en-tête Authorization. Il ne prouve PAS à lui seul que
// le jeton permet de créer de vrais comptes : cela dépendra des
// instructions du propriétaire.
const ORIGINAL_SITE = "https://darkvpn.vercel.app/";

export async function POST(req: NextRequest) {
  let body: { token?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ ok: false, status: "empty", message: "Aucun jeton saisi : colle le jeton du propriétaire dans le champ « Jeton du site original »." });
  }
  if (token.length < 10 || /\s/.test(token)) {
    return NextResponse.json({ ok: false, status: "invalid_format", message: "Format invalide : le jeton est trop court ou contient des espaces. Vérifie que tu as copié le jeton complet." });
  }
  // Vérification auprès du site original : GET avec le jeton en Bearer.
  // Délai 8 s. Le jeton n'est envoyé qu'au site original, jamais ailleurs.
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(ORIGINAL_SITE, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        signal: ctrl.signal,
        redirect: "manual",
      });
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 200) {
      return NextResponse.json({ ok: true, status: "accepted", message: "Le site original répond et accepte ce jeton (vérification partielle). La création de vrais comptes dépendra des instructions du propriétaire." });
    }
    if (res.status === 401 || res.status === 403) {
      return NextResponse.json({ ok: false, status: "invalid", message: "Jeton refusé par le site original (accès non autorisé). Vérifie le jeton ou demande un nouveau jeton au propriétaire." });
    }
    return NextResponse.json({ ok: false, status: "unknown", message: `Impossible de vérifier pour l'instant : le site original a répondu avec le code ${res.status}. Réessaie plus tard.` });
  } catch (e) {
    const reason = e instanceof Error && e.name === "AbortError"
      ? "le site original n'a pas répondu en 8 secondes"
      : "le site original est injoignable pour le moment";
    return NextResponse.json({ ok: false, status: "unknown", message: `Impossible de vérifier pour l'instant : ${reason}. Vérifie ta connexion et réessaie plus tard.` });
  }
}
