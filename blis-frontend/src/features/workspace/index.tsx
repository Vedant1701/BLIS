'use client';
import React from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {Workspace} from './workspace';
import {resolveRoute} from '@/config/navigation';
/** Mounted by the root layout so demo state survives navigation between valid routes. */
export function WorkspaceRouter({children}:{children:React.ReactNode}){
  const router=useRouter();
  const route=resolveRoute(usePathname());
  return route?<Workspace initialRoute={route} navigate={href=>router.push(href)}/>:<>{children}</>;
}
