import { ScrambleText } from "@/components/About/ScrambleText";
import { Magnetic } from "@/components/Cursor/Magnetic";
import { PixelIcon, type PixelIconName } from "@/components/PixelIcon";
import { ResumeTransitionLink } from "@/components/Navigation/ResumeTransitionLink";
import { portfolio } from "@/content/portfolio";

import { BackToTopLink } from "./BackToTopLink";
import { CopyEmailButton } from "./CopyEmailButton";
import styles from "./ContactFooter.module.css";
import { DogTownHud } from "./DogTownHud";
import { DogTownScene } from "./DogTownScene";
import { LocalTime } from "./LocalTime";

function socialIcon(title: string): PixelIconName {
  const key = title.toLowerCase();
  if (key.includes("github")) return "brand-github";
  if (key.includes("linkedin")) return "brand-linkedin";
  return "mail";
}

export function ContactFooter() {
  const { contact, hero, socials } = portfolio;
  const phoneHref = `tel:${contact.phone.replace(/[^+\d]/g, "")}`;

  return (
    <footer id="contact" className={styles.footer}>
      <div className={styles.stage}>
        <div className={styles.top}>
          <p className={styles.eyebrow}>(05) Contact</p>
          <p className={styles.availability}>
            {hero.availability ? "Available for work" : "Currently booked"}
          </p>
        </div>

        <div className={styles.main}>
          <p className={styles.prompt}>{contact.cta}</p>
          <ScrambleText
            as="h2"
            text="Get in touch"
            className={styles.heading}
          />
          <div className={styles.emailRow}>
          <Magnetic strength={0.2}>
            <a
              className={`${styles.email} pi-host`}
              href={`mailto:${contact.email}`}
              data-cursor="link"
            >
              <PixelIcon name="mail" />
              {contact.email}
            </a>
          </Magnetic>
          <CopyEmailButton email={contact.email} className={styles.copy} />
          </div>
        </div>

        <div className={styles.details}>
          <div>
            <p className={styles.label}>Based in</p>
            <p className={styles.withIcon}>
              <PixelIcon name="map-pin" />
              {hero.location}
            </p>
          </div>

          <div>
            <p className={styles.label}>Local time</p>
            <p className={styles.withIcon}>
              <PixelIcon name="clock" />
              <LocalTime
                timezone={contact.timezone}
                label={contact.timezoneLabel}
                className={styles.clock}
              />
            </p>
          </div>

          <div>
            <p className={styles.label}>Call</p>
            <p>
              <a
                href={phoneHref}
                data-cursor="link"
                className={`${styles.phone} ${styles.withIcon} pi-host`}
              >
                <PixelIcon name="phone" />
                {contact.phone}
              </a>
            </p>
          </div>

          <nav className={styles.socials} aria-label="Social links">
            <p className={styles.label}>Elsewhere</p>
            <div>
              {socials.map((social) => (
                <a
                  key={social.id}
                  href={social.link}
                  target={social.link.startsWith("http") ? "_blank" : undefined}
                  rel={
                    social.link.startsWith("http")
                      ? "noopener noreferrer"
                      : undefined
                  }
                  data-cursor="link"
                  className={`${styles.withIcon} pi-host`}
                >
                  <PixelIcon name={socialIcon(social.title)} />
                  {social.title}
                  {social.link.startsWith("http") ? (
                    <PixelIcon name="arrow-out" />
                  ) : null}
                </a>
              ))}
            </div>
          </nav>
        </div>

        <div className={styles.resumeNote}>
          Want the boring version?{" "}
          <Magnetic strength={0.2}>
            <ResumeTransitionLink
              href={portfolio.resumeUrl}
              className={`${styles.withIcon} pi-host`}
            >
              <PixelIcon name="file-text" />
              View résumé
            </ResumeTransitionLink>
          </Magnetic>
        </div>

        <DogTownScene
          dogName={contact.mascot.name}
          timezone={contact.timezone}
        />
      </div>

      <div className={styles.bottom}>
        <p>
          <span suppressHydrationWarning>
            © {new Date().getFullYear()} {portfolio.name} Jadhav
          </span>
        </p>
        <p className={styles.credit}>
          <span>{contact.credit}</span>
          <span aria-hidden="true" className={styles.creditDivider}>
            ·
          </span>
          <span>{contact.colophon}</span>
        </p>
        <DogTownHud dogName={contact.mascot.name} className={styles.hud} />
        <BackToTopLink>
          <PixelIcon name="arrow-up" />
        </BackToTopLink>
      </div>
    </footer>
  );
}
