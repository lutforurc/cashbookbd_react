import PreviewClient from '@/components/builder/PreviewClient';

export const dynamic = 'force-dynamic';

export default async function PreviewRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { id } = await params;
  const { embed } = await searchParams;

  return <PreviewClient pageId={Number(id)} embed={embed === '1'} />;
}
