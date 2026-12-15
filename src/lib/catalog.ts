import { getCollection, getEntry, type CollectionEntry } from "astro:content";

/**
 * Single source for routes, menus, cards and form selectors.
 * The header dropdown, the category cards and the enquiry selector all read
 * the same `activities` collection, so they can never drift apart.
 */

export type Family = "ballet" | "salud" | "otras";
export type Activity = CollectionEntry<"activities">;
export type Category = CollectionEntry<"categories">;

export const familyOrder: Family[] = ["ballet", "salud", "otras"];

export const familySlug: Record<Family, string> = {
  ballet: "clases-de-ballet-granada",
  salud: "salud-corporal",
  otras: "otras-disciplinas",
};

export const familyLabel: Record<Family, string> = {
  ballet: "Clases de ballet",
  salud: "Salud corporal",
  otras: "Otras disciplinas",
};

export function categoryHref(family: Family): string {
  return `/${familySlug[family]}/`;
}

export function activityHref(activity: Activity): string {
  return `/${familySlug[activity.data.family]}/${activity.id}/`;
}

/** Enquiry page with the activity preselected. */
export function enquiryHref(activity?: Activity): string {
  return activity ? `/contacto/?actividad=${activity.id}` : "/contacto/";
}

export async function getActivities(family?: Family): Promise<Activity[]> {
  const all = await getCollection("activities");
  return all
    .filter((entry) => !family || entry.data.family === family)
    .sort(
      (a, b) =>
        familyOrder.indexOf(a.data.family) -
          familyOrder.indexOf(b.data.family) || a.data.order - b.data.order,
    );
}

export async function getCategories(): Promise<Category[]> {
  const all = await getCollection("categories");
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getSchool() {
  const entry = await getEntry("school", "escuela");
  if (!entry) throw new Error("Missing src/content/school/escuela.md");
  return entry.data;
}

export type MenuLink = {
  label: string;
  href: string;
  /** Only `pending` is announced as "en preparación" in the header. */
  status: "complete" | "pending" | "review";
};

export type MenuItem = MenuLink & {
  children?: MenuLink[];
  /** Accessible name of the submenu toggle. */
  toggleLabel?: string;
};

/** The six header entries from Elena's navigation brief. */
export async function getSiteNavigation(): Promise<MenuItem[]> {
  const categories = await getCategories();
  const activities = await getActivities();

  const families: MenuItem[] = categories.map((category) => ({
    label: category.data.menuLabel,
    href: categoryHref(category.data.family),
    status: category.data.status,
    children: activities
      .filter((activity) => activity.data.family === category.data.family)
      .map((activity) => ({
        label: activity.data.menuLabel,
        href: activityHref(activity),
        status: activity.data.status,
      })),
  }));

  const shows = (await getCollection("performances")).sort(
    (a, b) => a.data.order - b.data.order,
  );
  const direct: MenuItem[] = directPages.map(({ label, href }) => {
    const status = directPageStatus(href);
    // Elena (2026-12-12): Espectáculos stays one landing page; its dropdown
    // links every production to its section there.
    if (href !== "/espectaculos/") return { label, href, status };
    return {
      label,
      href,
      status,
      toggleLabel: "Mostrar espectáculos",
      children: shows.map((show) => ({
        label: show.data.title,
        href: `${href}#${show.id}`,
        status,
      })),
    };
  });

  return [...families, ...direct];
}

/** Header entries after the class families, in Elena's order (01 · §2). */
export const directPages = [
  { label: "Espectáculos", href: "/espectaculos/" },
  { label: "Exámenes RAD", href: "/examenes-rad/" },
  { label: "Cursos", href: "/cursos/" },
] as const;

/**
 * "Otras páginas" from Elena's brief (01): the bar above the header on
 * desktop, the end of the menu on mobile.
 */
export const otherPages = [
  { label: "Sobre nosotros", href: "/sobre-nosotros/" },
  { label: "Regala danza", href: "/regala-danza/" },
  { label: "Blog", href: "/blog/" },
  { label: "Horarios", href: "/horarios/" },
  { label: "Contacto", href: "/contacto/" },
] as const;

/**
 * Built pages with real content that are still waiting for owner review.
 * They stay noindex but are no longer announced as "en preparación".
 */
export const reviewPaths: string[] = [
  "/espectaculos/",
  "/sobre-nosotros/",
  "/examenes-rad/",
  "/cursos/",
  "/regala-danza/",
];

/** One status per route, shared by the header and the page itself. */
export function directPageStatus(href: string): MenuLink["status"] {
  if (pendingPages.some((page) => page.path === href)) return "pending";
  return reviewPaths.includes(href) ? "review" : "complete";
}

export type PendingPage = {
  /** Route with leading and trailing slash. */
  path: string;
  title: string;
  /** What Elena or the school still has to provide. */
  needs: string[];
};

/**
 * Pages that receive visible links but are not built yet. They render an
 * explicit "en preparación" page (never a 404) and are excluded from the
 * verified-page tests.
 */
export const pendingPages: PendingPage[] = [
  {
    // Remove this entry when src/pages/blog/ is built.
    path: "/blog/",
    title: "Blog",
    needs: ["Primeros artículos y responsable editorial"],
  },
  {
    path: "/legal/privacy-policy/",
    title: "Política de privacidad",
    needs: ["Texto legal revisado, responsable del tratamiento y buzón"],
  },
  {
    path: "/legal/legal-notice/",
    title: "Aviso legal",
    needs: ["Datos del titular"],
  },
  {
    path: "/legal/cookie-policy/",
    title: "Política de cookies",
    needs: ["Revisar según las integraciones que se publiquen"],
  },
];
