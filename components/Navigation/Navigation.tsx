'use client'

import {useEffect, useRef, useState} from 'react'
import {usePathname, useRouter} from 'next/navigation'

import {INTRO_COMPLETE_EVENT, playNavigationIntro} from '@/animations/navigation'
import {PixelIcon} from '@/components/PixelIcon'
import {navigation} from '@/content/navigation'
import {resumeDocument} from '@/content/resume'
import {useResumeMode} from '@/components/Resume/resumeMode'
import {useActiveSection} from '@/hooks/useActiveSection'
import {useHeroDocked} from '@/hooks/useHeroDocked'
import {useMagneticHover} from '@/hooks/useMagneticHover'
import {useSmoothScroll} from '@/hooks/useSmoothScroll'
import {transitionViaOverlay} from '@/lib/routeTransition'

import {HeaderSticker} from './HeaderSticker'
import {Logo} from './Logo'
import {MobileMenu} from './MobileMenu'
import {MobileNav} from './MobileNav'
import {NavItem} from './NavItem'
import styles from './Navigation.module.css'

export function Navigation() {
	const pathname = usePathname()
	const router = useRouter()
	const resumeMode = useResumeMode()
	const isResume = pathname?.startsWith('/resume') ?? false
	const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
	const stickerDocked = useHeroDocked(pathname)
	const scrollToSection = useSmoothScroll()
	const sectionIds = navigation.filter((item) => !item.href).map((item) => item.id)
	const activeSection = useActiveSection(sectionIds)
	const transitioning = useRef(false)

	const logoRef = useRef<HTMLSpanElement>(null)
	const linkRefs = useRef<HTMLAnchorElement[]>([])
	const hasPlayedIntro = useRef(false)

	const magneticOne = useMagneticHover<HTMLDivElement>()
	const magneticTwo = useMagneticHover<HTMLDivElement>()
	const magneticThree = useMagneticHover<HTMLDivElement>()
	const magneticFour = useMagneticHover<HTMLDivElement>()
	const magneticFive = useMagneticHover<HTMLDivElement>()
	const magneticSix = useMagneticHover<HTMLDivElement>()
	const magneticHandlers = [magneticOne, magneticTwo, magneticThree, magneticFour, magneticFive, magneticSix]

	useEffect(() => {
		if (pathname !== '/') return

		const runIntro = () => {
			if (hasPlayedIntro.current && process.env.NODE_ENV !== 'development') {
				return
			}
			hasPlayedIntro.current = true

			playNavigationIntro({
				logo: logoRef.current,
				links: linkRefs.current.filter(Boolean),
			})
		}

		if (document.documentElement.dataset.intro === 'complete') {
			runIntro()
			return
		}

		window.addEventListener(INTRO_COMPLETE_EVENT, runIntro)

		return () => {
			window.removeEventListener(INTRO_COMPLETE_EVENT, runIntro)
		}
	}, [pathname])

	const setLinkRef = (index: number) => (element: HTMLAnchorElement | null) => {
		if (element) linkRefs.current[index] = element
	}

	const goWithTransition = async (href: string) => {
		if (transitioning.current) return
		transitioning.current = true
		try {
			await transitionViaOverlay(href, (next) => {
				router.push(next)
			})
		} finally {
			transitioning.current = false
		}
	}

	const onNavigate = (id: string) => {
		if (isResume) {
			void goWithTransition(id === 'top' ? '/classic' : `/classic#${id}`)
			return
		}
		void scrollToSection(id)
	}

	const onPageNavigate = (href: string) => {
		if (href === pathname) return
		void goWithTransition(href)
	}

	const headerClassName = [styles.header, isResume ? styles.headerSolid : '', !isResume && stickerDocked ? styles.headerDocked : ''].filter(Boolean).join(' ')

	const desktopItems = isResume ? navigation.filter((item) => item.id === 'resume') : navigation

	return (
		<>
			<header className={headerClassName}>
				<div className={styles.inner}>
					<Logo
						innerRef={logoRef}
						href={isResume ? '/classic' : '#top'}
						onClick={() => {
							if (isResume) {
								void goWithTransition('/')
								return
							}
							void scrollToSection('top')
						}}
					/>

					<nav
						className={styles.desktopNav}
						aria-label='Primary'>
						{isResume ? (
							<NavItem
								number='00'
								label='Portfolio'
								href='/'
								isPageLink
								icon='back'
								isActive={false}
								wrapRef={magneticHandlers[0]?.ref}
								itemRef={setLinkRef(0)}
								onNavigate={onNavigate}
								onPageNavigate={onPageNavigate}
								onMouseMove={magneticHandlers[0]?.onMouseMove ?? (() => undefined)}
								onMouseLeave={magneticHandlers[0]?.onMouseLeave ?? (() => undefined)}
							/>
						) : null}

						{desktopItems.map((item, index) => {
							const magneticIndex = isResume ? index + 1 : index
							const magnetic = magneticHandlers[magneticIndex]
							const isPageLink = Boolean(item.href) || isResume
							const href = item.href ?? (isResume ? `/classic#${item.id}` : `#${item.id}`)
							const isActive = item.href ? isResume && item.id === 'resume' : !isResume && activeSection === item.id

							return (
								<NavItem
									key={item.id}
									number={item.number}
									label={item.label}
									href={href}
									isPageLink={isPageLink}
									isActive={isActive}
									wrapRef={magnetic?.ref}
									itemRef={setLinkRef(magneticIndex)}
									onNavigate={onNavigate}
									onPageNavigate={onPageNavigate}
									onMouseMove={magnetic?.onMouseMove ?? (() => undefined)}
									onMouseLeave={magnetic?.onMouseLeave ?? (() => undefined)}
								/>
							)
						})}

						{isResume && resumeMode ? (
							<div
								className={styles.resumeTools}
								role='group'
								aria-label='Resume actions'>
								<div
									className={styles.viewToggle}
									role='group'
									aria-label='Resume view'>
									{(
										[
											{mode: 'classic', label: 'Classic', icon: 'file-text'},
											{mode: 'ascii', label: 'ASCII', icon: 'terminal'},
										] as const
									).map((option) => (
										<button
											key={option.mode}
											type='button'
											className={`${styles.viewToggleOption} pi-host`}
											aria-pressed={resumeMode.mode === option.mode}
											data-cursor='button'
											onClick={() => resumeMode.setMode(option.mode)}>
											<PixelIcon
												name={option.icon}
												size={14}
											/>
											{option.label}
										</button>
									))}
								</div>
								<div className={styles.resumeIconGroup}>
									<a
										href={resumeDocument.pdfPath}
										download='Mandar_Jadhav_Resume.pdf'
										className={`${styles.resumeIconButton} pi-host`}
										aria-label='Download PDF'
										data-cursor='button'>
										<PixelIcon
											name='download'
											size={20}
										/>
										<span
											className={styles.resumeTooltip}
											aria-hidden='true'>
											Download PDF
										</span>
									</a>
									<button
										type='button'
										className={`${styles.resumeIconButton} pi-host`}
										aria-label='Print'
										data-cursor='button'
										onClick={() => window.print()}>
										<PixelIcon
											name='printer'
											size={20}
										/>
										<span
											className={styles.resumeTooltip}
											aria-hidden='true'>
											Print
										</span>
									</button>
								</div>
							</div>
						) : null}
					</nav>

					<MobileNav
						isOpen={isMobileMenuOpen}
						onOpen={() => setIsMobileMenuOpen(true)}
						onClose={() => setIsMobileMenuOpen(false)}
					/>
				</div>
			</header>

			{!isResume ? (
				<HeaderSticker
					docked={stickerDocked}
					onClick={() => scrollToSection('top')}
				/>
			) : null}

			<MobileMenu
				isOpen={isMobileMenuOpen}
				onClose={() => setIsMobileMenuOpen(false)}
				onNavigate={onNavigate}
				onPageNavigate={onPageNavigate}
			/>
		</>
	)
}
