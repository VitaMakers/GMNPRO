-- Limita o bucket público post-media a imagens e a um tamanho máximo, no servidor.
-- Antes, o bucket aceitava qualquer tipo de arquivo e qualquer tamanho (uploads
-- sem validação). Agora o Supabase Storage recusa o upload que não bater com
-- estas regras, independente do que o cliente envie.
update storage.buckets
   set file_size_limit = 10485760,  -- 10 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'post-media';
