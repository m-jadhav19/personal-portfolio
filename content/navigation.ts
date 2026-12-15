import { portfolio } from "@/content/portfolio";

export type NavigationItem = {
  id: string;
  label: string;
  number: string;
  /** Page route. When set, this item navigates instead of scrolling to a section. */
  href?: string;
};

export const navigation: NavigationItem[] = [
  { id: "projects", label: "Projects", number: "01" },
  { id: "about", label: "About", number: "02" },
  { id: "lab", label: "Lab", number: "03" },
  { id: "experience", label: "Experience", number: "04" },
  { id: "contact", label: "Contact", number: "05" },
  { id: "resume", label: "Resume", number: "06", href: "/resume" },
];

export type MobileExtraLink = {
  label: string;
  href: string;
  external?: boolean;
};

export const mobileExtraLinks: MobileExtraLink[] = [
  { label: "Github", href: "https://github.com/m-jadhav19/", external: true },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/mjadhav19/",
    external: true,
  },
  {
    label: "Email",
    href: portfolio.socials.find((item) => item.id === "3")?.link ?? "mailto:jadhavmandar44@gmail.com",
  },
];
