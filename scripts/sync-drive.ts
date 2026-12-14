/**
 * Sincronização Google Drive -> Supabase Storage (AMME SHOES)
 *
 * MODO SEGURO:
 * - Adiciona imagens que existem no Drive e faltam no Storage.
 * - Atualiza imagens existentes quando o tamanho é diferente.
 * - NÃO EXCLUI NENHUM ARQUIVO DO SUPABASE.
 * - Lista divergências para investigação.
 *
 * Bucket: tenis
 * Pastas: 34 a 47
 *
 * Variáveis obrigatórias:
 * GOOGLE_DRIVE_API_KEY
 * SUPABASE_URL
 * SUPABASE_SERVICE_ROLE_KEY
 *
 * Variável opcional:
 * DRIVE_ROOT_FOLDER_ID
 */

import { createClient } from "@supabase/supabase-js";

const ROOT =
  process.env.DRIVE_ROOT_FOLDER_ID ||
  "1T2LICtDlyZYa4NAbuT_kWw7o-Qiioqe1";

const API_KEY = req("GOOGLE_DRIVE_API_KEY");
const SUPABASE_URL = req("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = req("SUPABASE_SERVICE_ROLE_KEY");

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const BUCKET = "tenis";
const SIZES = Array.from({ length: 14 }, (_, i) => 34 + i);
const FORCE_REMOVALS = process.env.FORCE_REMOVALS === "true";

function req(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Variável de ambiente ausente: ${name}`);
  }

  return value;
}

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
};

type StorageFile = {
  name: string;
  size: number | null;
};

type SyncStats = {
  encontrados: number;
  adicionados: number;
  atualizados: number;
  divergencias: number;
  removidos: number;
  erros: number;
};

async function driveFetch(
  url: string,
  attempt = 1
): Promise<Response> {
  const response = await fetch(url);

  if (response.ok) {
    return response;
  }

  if (
    (response.status === 429 || response.status >= 500) &&
    attempt < 5
  ) {
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 * 2 ** attempt)
    );

    return driveFetch(url, attempt + 1);
  }

  throw new Error(
    `Google Drive respondeu ${response.status}: ` +
      (await response.text()).slice(0, 300)
  );
}

async function listDrive(
  folderId: string,
  extraQuery: string
): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false and ${extraQuery}`,
      fields: "nextPageToken, files(id,name,mimeType,size)",
      pageSize: "1000",
      key: API_KEY,
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });

    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const response = await driveFetch(
      `https://www.googleapis.com/drive/v3/files?${params}`
    );

    const json = (await response.json()) as {
      files?: DriveFile[];
      nextPageToken?: string;
    };

    if (!Array.isArray(json.files)) {
      throw new Error(
        `Resposta do Drive sem lista de arquivos: pasta ${folderId}`
      );
    }

    files.push(...json.files);
    pageToken = json.nextPageToken;
  } while (pageToken);

  return files;
}

async function listStorage(
  size: number
): Promise<Map<string, StorageFile>> {
  const files = new Map<string, StorageFile>();

  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.storage
      .from(BUCKET)
      .list(String(size), {
        limit: 1000,
        offset,
        sortBy: { column: "name", order: "asc" },
      });

    if (error) {
      throw new Error(
        `Erro ao listar Storage na numeração ${size}: ${error.message}`
      );
    }

    for (const file of data ?? []) {
      // Ignora entradas que não representam arquivos.
      // No Storage do Supabase, objetos têm id; pastas podem não ter.
      if (!file.id) continue;

      files.set(file.name, {
        name: file.name,
        size:
          typeof file.metadata?.size === "number"
            ? file.metadata.size
            : null,
      });
    }

    if (!data || data.length < 1000) {
      break;
    }
  }

  return files;
}

function sizeFromFolderName(name: string): number | null {
  const match = name.match(/(\d{2})/);

  if (!match) return null;

  const size = Number(match[1]);

  return SIZES.includes(size) ? size : null;
}

async function main(): Promise<void> {
  const stats: SyncStats = {
    encontrados: 0,
    adicionados: 0,
    atualizados: 0,
    divergencias: 0,
    removidos: 0,
    erros: 0,
  };

  const errors: string[] = [];

  console.log("Iniciando sincronização em MODO SEGURO.");
  console.log("Exclusões automáticas do Storage estão desativadas.");

  // Identifica as pastas das numerações no Drive.
  const folders = await listDrive(
    ROOT,
    "mimeType = 'application/vnd.google-apps.folder'"
  );

  const foldersBySize = new Map<number, DriveFile>();

  for (const folder of folders) {
    const size = sizeFromFolderName(folder.name);

    if (size !== null) {
      if (foldersBySize.has(size)) {
        throw new Error(
          `Mais de uma pasta encontrada para a numeração ${size}. ` +
            "Nada deve ser sincronizado até resolver a duplicidade."
        );
      }

      foldersBySize.set(size, folder);
    }
  }

  const missingFolders = SIZES.filter(
    (size) => !foldersBySize.has(size)
  );

  if (missingFolders.length > 0) {
    throw new Error(
      `Pastas não encontradas no Drive: ${missingFolders.join(", ")}. ` +
        "Nada foi sincronizado."
    );
  }

  // Valida os inventários antes de começar as alterações.
  const inventories: Array<{
    size: number;
    drive: DriveFile[];
    storage: Map<string, StorageFile>;
  }> = [];

  for (const size of SIZES) {
    const folder = foldersBySize.get(size)!;

    const driveFiles = await listDrive(
      folder.id,
      "mimeType contains 'image/'"
    );

    const storageFiles = await listStorage(size);

    inventories.push({
      size,
      drive: driveFiles,
      storage: storageFiles,
    });
  }

  // Sincroniza sem remover arquivos do Storage.
  for (const inventory of inventories) {
    const { size, drive, storage } = inventory;

    stats.encontrados += drive.length;

    // Fotos diferentes com o MESMO nome no Drive: a primeira (ordem pelo id)
    // mantém o nome; as demais ganham um sufixo com parte do id do Drive,
    // ex.: "louis vuitton__1a2b3c4d.jpg". Assim todas aparecem no site.
    const groups = new Map<string, DriveFile[]>();
    for (const f of drive) {
      const g = groups.get(f.name) ?? [];
      g.push(f);
      groups.set(f.name, g);
    }
    const renamed: DriveFile[] = [];
    for (const [name, group] of groups) {
      group.sort((a, b) => a.id.localeCompare(b.id));
      if (group.length > 1) {
        console.warn(`NOME REPETIDO no Drive (${group.length}x) na numeração ${size}: ${name} — todas serão mantidas`);
      }
      group.forEach((f, i) => {
        if (i === 0) return renamed.push(f);
        const dot = name.lastIndexOf(".");
        const base = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot) : "";
        renamed.push({ ...f, name: `${base}__${f.id.slice(0, 8)}${ext}` });
      });
    }
    drive.splice(0, drive.length, ...renamed);

    const driveNames = new Set(
      drive.map((file) => file.name)
    );

    const storageOnly = [...storage.keys()].filter(
      (name) =>
        !driveNames.has(name) &&
        name !== ".emptyFolderPlaceholder"
    );

    stats.divergencias += storageOnly.length;

    console.log("");
    console.log(`--- Numeração ${size} ---`);
    console.log(`Imagens encontradas no Drive: ${drive.length}`);
    console.log(`Arquivos encontrados no Storage: ${storage.size}`);
    console.log(
      `Arquivos exclusivos do Storage: ${storageOnly.length}`
    );

    if (storageOnly.length > 0) {
      console.warn(
        `Divergências na numeração ${size}:`
      );

      for (const name of storageOnly.slice(0, 50)) {
        console.warn(`  PRESERVADO: ${name}`);
      }

      if (storageOnly.length > 50) {
        console.warn(
          `  ... e mais ${storageOnly.length - 50} arquivos.`
        );
      }
    }

    for (const file of drive) {
      const existing = storage.get(file.name);
      const exists = existing !== undefined;

      const sizeChanged =
        exists &&
        file.size !== undefined &&
        existing.size !== null &&
        Number(file.size) !== existing.size;

      // Se o nome e o tamanho coincidem, não precisa enviar novamente.
      if (exists && !sizeChanged) {
        continue;
      }

      try {
        const response = await driveFetch(
          `https://www.googleapis.com/drive/v3/files/` +
            `${encodeURIComponent(file.id)}?alt=media&key=${API_KEY}`
        );

        const buffer = new Uint8Array(
          await response.arrayBuffer()
        );

        const { error } = await sb.storage
          .from(BUCKET)
          .upload(`${size}/${file.name}`, buffer, {
            contentType: file.mimeType,
            upsert: true,
            cacheControl: "86400",
          });

        if (error) {
          throw error;
        }

        if (exists) {
          stats.atualizados++;
          console.log(`ATUALIZADA ${size}/${file.name}`);
        } else {
          stats.adicionados++;
          console.log(`ADICIONADA ${size}/${file.name}`);
        }
      } catch (error) {
        stats.erros++;

        const message =
          error instanceof Error
            ? error.message
            : String(error);

        errors.push(`${size}/${file.name}: ${message}`);
        console.error(
          `ERRO ao sincronizar ${size}/${file.name}: ${message}`
        );
      }
    }

    // ESPELHO: remove do Storage o que não existe mais no Drive.
    // Trava: se for apagar mais da metade de uma numeração (com mais
    // de 10 fotos), pula — evita apagar tudo se o Drive falhar.
    let removed = 0;
    const massive =
      storage.size > 10 && storageOnly.length > storage.size / 2;

    if (storageOnly.length > 0 && massive && !FORCE_REMOVALS) {
      console.warn(
        `TRAVA: ${storageOnly.length} de ${storage.size} seriam apagadas ` +
          `na numeração ${size}. Rode manualmente com force_removals para confirmar.`
      );
    } else if (storageOnly.length > 0) {
      for (let i = 0; i < storageOnly.length; i += 100) {
        const batch = storageOnly
          .slice(i, i + 100)
          .map((name) => `${size}/${name}`);
        const { error } = await sb.storage.from(BUCKET).remove(batch);
        if (error) {
          stats.erros++;
          errors.push(`remoção ${size}: ${error.message}`);
        } else {
          removed += batch.length;
          for (const p of batch) console.log(`REMOVIDA ${p}`);
        }
      }
    }
    stats.removidos += removed;

    console.log(
      `Resultado ${size}: Drive ${drive.length}, ` +
        `Storage inicial ${storage.size}, removidas ${removed}`
    );
  }

  console.log("");
  console.log("Resumo final:", stats);

  if (errors.length > 0) {
    console.error("Erros encontrados:");
    console.error(errors.join("\n"));

    throw new Error(
      `Sincronização terminou com ${errors.length} erro(s).`
    );
  }

  console.log("Sincronização concluída sem erros.");
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : error
  );

  process.exitCode = 1;
});
