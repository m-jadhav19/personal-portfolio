'use client'

import type {Ref} from 'react'

import {PixelIcon, type PixelIconName} from '@/components/PixelIcon'

import styles from './Navigation.module.css'

type NavItemProps = {
	number: string
	label: string
	href: string
	isActive?: boolean
	isPageLink?: boolean
	/** Optional leading pixel icon. "back" draws the up arrow turned to point left. */
	icon?: PixelIconName | 'back'
	wrapRef?: Ref<HTMLDivElement>
	itemRef?: Ref<HTMLAnchorElement>
	onNavigate: (id: string) => void
	onPageNavigate?: (href: string) => void
	onMouseMove: (event: React.MouseEvent<HTMLDivElement>) => void
	onMouseLeave: () => void
}

export function NavItem({number, label, href, isActive = false, isPageLink = false, icon, wrapRef, itemRef, onNavigate, onPageNavigate, onMouseMove, onMouseLeave}: NavItemProps) {
	const id = href.replace(/^#/, '').replace(/^\//, '')
	const className = `${styles.navItem} ${isActive ? styles.navItemActive : ''}${icon ? ' pi-host' : ''}`

	return (
		<div
			ref={wrapRef}
			className={styles.navItemWrap}
			onMouseMove={onMouseMove}
			onMouseLeave={onMouseLeave}>
			<a
				ref={itemRef}
				href={href}
				className={className}
				data-intro='nav-item'
				data-cursor='nav'
				aria-current={isActive ? (isPageLink ? 'page' : 'true') : undefined}
				onClick={(event) => {
					event.preventDefault()
					if (isPageLink) {
						onPageNavigate?.(href)
						return
					}
					onNavigate(href.replace(/^#/, ''))
				}}>
				{icon ? (
					<span className={`${styles.navIcon} ${icon === 'back' ? styles.navIconBack : ''}`}>
						<PixelIcon
							name={icon === 'back' ? 'arrow-up' : icon}
							size={14}
						/>
					</span>
				) : null}
				<span className={styles.navNumber}>{number}</span>
				<span className={styles.navLabel}>{label}</span>
			</a>
		</div>
	)
}
