import { getCurrentUser } from "@/lib/auth/session";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * A lesson file download for a student. Reads the row and signs the URL through the user's session, so
 * RLS decides (lesson_files_select_entitled and the storage.objects policy): no access means 404, the same
 * answer as a file that doesn't exist. The signed link lives one minute and is not cached.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const notFound = new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!UUID.test(id)) return notFound;
  if (!(await getCurrentUser())) return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });

  const supabase = await createSupabaseServerClient();
  const { data: file } = await supabase.from("lesson_files").select("storage_path, file_name").eq("id", id).maybeSingle();
  if (!file) return notFound;
  const { data, error } = await supabase.storage.from("lesson-files").createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !data) {
    console.error(JSON.stringify({ at: "lessonFileDownload", fileId: id, error: error?.message }));
    return notFound;
  }
  return new Response(null, { status: 303, headers: { Location: data.signedUrl, "Cache-Control": "no-store" } });
}
