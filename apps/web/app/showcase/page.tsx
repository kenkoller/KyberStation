import { MovedPage } from '@/components/marketing/MovedPage';
import { movedMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = movedMetadata('/gallery');

export default function ShowcasePage() {
  return <MovedPage to="/gallery" place="the gallery" />;
}
