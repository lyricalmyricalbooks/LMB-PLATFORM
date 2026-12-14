import { starterBookingSamples } from "../app/admin/studio/starterWalkthrough";

// Only the public demo uses these examples. Creating a shop never installs a price list or a team.
export function demoAppointments(theme: Parameters<typeof starterBookingSamples>[0], starter: string, french: boolean) {
  const t = (en: string, fr: string) => french ? fr : en;
  if (starter !== "starter-commission") {
    const samples = starterBookingSamples(theme);
    return { ...samples, starterServices: samples.starterServices.map(service => ({
      ...service,
      ...(service.location === "The studio" ? { location: t("The studio", "À l’atelier") } : {}),
      ...(service.places > 1 ? { allowGroup: true, maxGroup: Math.min(4, service.places) } : {}),
    })) };
  }

  const consultation = (id: string, name: string, description: string, minutes: number, priceMinor: number) => ({
    id, name, description, minutes, priceMinor, payment: priceMinor ? "full" : "free",
    location: t("Hollis & Pine workshop", "Atelier Hollis & Pine"),
    group: t("Custom furniture", "Meubles sur mesure"),
  });
  return {
    starterServices: [
      consultation("project", t("First conversation", "Première rencontre"),
        t("Bring a sketch or a photo. We’ll discuss the space, budget and timeline.", "Apportez un croquis ou une photo. Parlons de votre espace, de votre budget et des délais."), 20, 0),
      consultation("wood", t("Wood and finish selection", "Choix du bois et du fini"),
        t("Compare oak, walnut and ash samples in daylight and try different finishes.", "Comparez le chêne, le noyer et le frêne à la lumière du jour et essayez différents finis."), 30, 3500),
      consultation("design", t("Design session", "Séance de conception"),
        t("Work with a maker to turn your measurements into a scaled drawing.", "À partir de vos mesures, réalisez un dessin à l’échelle avec un ébéniste."), 90, 12500),
      consultation("repair", t("Restoration assessment", "Évaluation de restauration"),
        t("Bring a small piece or detailed photos to plan repairs and refinishing.", "Apportez un petit meuble ou des photos détaillées pour planifier les réparations et la finition."), 45, 5500),
    ],
    starterTeam: [
      { id: "lee", name: "Lee", serviceIds: ["project", "wood", "design"], bio: t("Cabinetmaker and designer.", "Ébéniste et designer.") },
      { id: "camille", name: "Camille", serviceIds: ["project", "wood", "repair"], bio: t("Furniture restoration and finishing.", "Restauration et finition de meubles.") },
    ],
  };
}
