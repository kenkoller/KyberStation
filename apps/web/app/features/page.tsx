import { MovedPage } from '@/components/marketing/MovedPage';
import { movedMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = movedMetadata('/');

export default function FeaturesPage() {
  return <MovedPage to="/" place="the home page" />;
}
