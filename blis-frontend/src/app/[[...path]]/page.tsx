import {notFound} from 'next/navigation';
import {resolveRoute} from '@/config/navigation';
/** The persistent root workspace renders the route-specific screen. */
export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path}=await params;
  if(!resolveRoute('/'+(path??[]).join('/')))notFound();
  return null;
}
