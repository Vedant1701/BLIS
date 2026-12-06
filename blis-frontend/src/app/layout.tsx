import type { Metadata } from 'next';
import './globals.css';
import {WorkspaceRouter} from '@/features/workspace';
export const metadata: Metadata = { title: 'BLIS | Bharat Legal Intelligence System', description: 'A citizen-first legal information workspace. Interactive academic prototype.', icons: { icon: '/blis.svg' } };
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body><WorkspaceRouter>{children}</WorkspaceRouter></body></html>; }
