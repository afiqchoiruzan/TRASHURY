import type {
  ItemAntrean,
  ItemAntreanBaru,
  PenyimpananAntrean,
  PerubahanAntrean,
  StatusAntrean,
} from './sinkronisasi.js';

const TOKO = 'antrean';

function tunggu<T>(permintaan: IDBRequest<T>): Promise<T> {
  return new Promise((selesai, gagal) => {
    permintaan.onsuccess = () => selesai(permintaan.result);
    permintaan.onerror = () => gagal(permintaan.error);
  });
}

function tuntas(trx: IDBTransaction): Promise<void> {
  return new Promise((selesai, gagal) => {
    trx.oncomplete = () => selesai();
    trx.onabort = () => gagal(trx.error);
    trx.onerror = () => gagal(trx.error);
  });
}

/** Antrean di IndexedDB, tetap ada walau tab ditutup atau komputer dimatikan. */
export class AntreanIndexedDb implements PenyimpananAntrean {
  private readonly db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  static async buka(
    nama = 'trashury-antrean',
    pabrik: IDBFactory = indexedDB,
  ): Promise<AntreanIndexedDb> {
    const permintaan = pabrik.open(nama, 1);
    permintaan.onupgradeneeded = () => {
      const toko = permintaan.result.createObjectStore(TOKO, {
        keyPath: 'urutan',
        autoIncrement: true,
      });
      toko.createIndex('id', 'id', { unique: true });
      toko.createIndex('status', 'status');
    };
    return new AntreanIndexedDb(await tunggu(permintaan));
  }

  async tambah(item: ItemAntreanBaru): Promise<void> {
    const trx = this.db.transaction(TOKO, 'readwrite');
    const akhir = tuntas(trx);
    const toko = trx.objectStore(TOKO);
    const cari = toko.index('id').getKey(item.id);
    cari.onsuccess = () => {
      if (cari.result === undefined) toko.add(item);
    };
    await akhir;
  }

  async menurutStatus(status: StatusAntrean): Promise<ItemAntrean[]> {
    const toko = this.db.transaction(TOKO, 'readonly').objectStore(TOKO);
    const baris = (await tunggu(toko.index('status').getAll(status))) as ItemAntrean[];
    return baris.sort((a, b) => a.urutan - b.urutan);
  }

  async perbarui(id: string, perubahan: PerubahanAntrean): Promise<void> {
    const trx = this.db.transaction(TOKO, 'readwrite');
    const akhir = tuntas(trx);
    const toko = trx.objectStore(TOKO);
    const cari = toko.index('id').get(id);
    cari.onsuccess = () => {
      if (cari.result) toko.put({ ...cari.result, ...perubahan });
    };
    await akhir;
  }

  async hapus(id: string): Promise<void> {
    const trx = this.db.transaction(TOKO, 'readwrite');
    const akhir = tuntas(trx);
    const toko = trx.objectStore(TOKO);
    const cari = toko.index('id').getKey(id);
    cari.onsuccess = () => {
      if (cari.result !== undefined) toko.delete(cari.result);
    };
    await akhir;
  }

  tutup(): void {
    this.db.close();
  }
}
