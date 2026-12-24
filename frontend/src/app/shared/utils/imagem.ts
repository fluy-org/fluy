const TAMANHO_MAXIMO_IMAGEM_BYTES = 5 * 1024 * 1024;
const LADO_MAXIMO_PX = 2_400;
const QUALIDADE_JPEG = 0.85;

// Câmeras de celular passam fácil dos 5 MB aceitos pela API. Se o navegador não
// conseguir reduzir, devolve o original e a validação de tamanho avisa.
export async function reduzirImagemGrande(arquivo: File): Promise<File> {
  if (arquivo.size <= TAMANHO_MAXIMO_IMAGEM_BYTES) {
    return arquivo;
  }

  try {
    const imagem = await createImageBitmap(arquivo);
    const escala = Math.min(
      1,
      LADO_MAXIMO_PX / Math.max(imagem.width, imagem.height),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(imagem.width * escala);
    canvas.height = Math.round(imagem.height * escala);
    canvas
      .getContext('2d')
      ?.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    imagem.close();

    const conteudo = await new Promise<Blob | null>((resolver) =>
      canvas.toBlob(resolver, 'image/jpeg', QUALIDADE_JPEG),
    );

    return conteudo
      ? new File([conteudo], arquivo.name.replace(/\.\w+$/, '.jpg'), {
          type: 'image/jpeg',
        })
      : arquivo;
  } catch {
    return arquivo;
  }
}
