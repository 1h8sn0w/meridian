import type { Rest } from '../rest.ts'

export async function archivePlanSource(
  rest: Rest,
  familyId: string,
  fileName: string | null,
  sourceText: string,
): Promise<void> {
  const { error } = await rest.from('pdf_import').insert({
    family_id: familyId,
    file_name: fileName,
    source_text: sourceText,
  })
  if (error) throw new Error(error.message)
}
