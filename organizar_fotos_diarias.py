import os
import re
import shutil
from datetime import datetime
from tkinter import Tk, filedialog

# --- Config ---
DRY_RUN = os.environ.get('DRY_RUN', '0') == '1'  # Leer de variable de entorno

# Para EXIF:
try:
    from PIL import Image
    from PIL.ExifTags import TAGS
    PIL_OK = True
except ImportError:
    PIL_OK = False

JPEG_EXT = {"jpg", "jpeg", "jpe"}
RAW_EXT = {"arw", "cr2", "cr3", "nef", "raf", "orf", "rw2", "dng", "pef", "srw"}
SIDECAR_EXT = {"xmp", "pp3"}  # se mueven con el RAW si comparten nombre base

# Carpeta patrón de fecha (YYYY-MM-DD)
RE_FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}$")

def pedir_carpetas():
    root = Tk()
    root.withdraw()
    
    carpeta_origen = filedialog.askdirectory(title="Selecciona la carpeta ORIGEN (donde están los archivos a organizar)")
    if not carpeta_origen:
        return None, None
    
    carpeta_destino = filedialog.askdirectory(title="Selecciona la carpeta DESTINO (donde se organizarán por fecha)")
    if not carpeta_destino:
        return None, None
    
    return carpeta_origen, carpeta_destino

def pedir_carpetas_args(args):
    """Obtiene carpetas desde argumentos de línea de comandos"""
    if len(args) >= 3:
        return args[1], args[2]
    return None, None

def es_fecha_dir(nombre_dir):
    return bool(RE_FECHA.match(nombre_dir))

def ruta_unica(destino_dir, nombre_archivo):
    base, ext = os.path.splitext(nombre_archivo)
    candidato = os.path.join(destino_dir, nombre_archivo)
    contador = 1
    while os.path.exists(candidato):
        candidato = os.path.join(destino_dir, f"{base}_{contador}{ext}")
        contador += 1
    return candidato

def asegurar_carpeta(path):
    os.makedirs(path, exist_ok=True)

def mover(origen, destino_dir, nombre):
    asegurar_carpeta(destino_dir)
    destino_final = ruta_unica(destino_dir, nombre)
    
    # Verificar que el archivo origen existe antes de intentar moverlo
    if not os.path.exists(origen):
        print(f"⚠️  Archivo no encontrado, omitiendo: {origen}")
        return None
    
    if DRY_RUN:
        print(f"[DRY-RUN] Movería: {origen}  →  {destino_final}")
    else:
        try:
            shutil.move(origen, destino_final)
            print(f"✅ Movido: {os.path.basename(origen)}  →  {os.path.relpath(destino_final, start=os.path.dirname(destino_final))}")
        except (PermissionError, OSError, FileNotFoundError) as e:
            # Si falla move (por permisos/OneDrive/archivo no encontrado), intentar copiar
            print(f"⚠️  Error moviendo {os.path.basename(origen)}: {e}")
            if not os.path.exists(origen):
                print(f"❌ El archivo ya no existe, omitiendo")
                return None
            try:
                shutil.copy2(origen, destino_final)
                print(f"📋 Copiado en su lugar: {os.path.basename(origen)}  →  {os.path.relpath(destino_final, start=os.path.dirname(destino_final))}")
                print(f"   ⚠️  NOTA: El archivo original NO fue eliminado por problemas de permisos")
            except Exception as copy_err:
                print(f"❌ Error también al copiar {os.path.basename(origen)}: {copy_err}")
                return None
    return destino_final

def _leer_exif_datetime_original(ruta):
    if not PIL_OK:
        return None
    try:
        with Image.open(ruta) as img:
            exif = img.getexif()
            if not exif:
                return None
            key_dt = None
            for key, val in exif.items():
                tag = TAGS.get(key, key)
                if tag == "DateTimeOriginal":
                    key_dt = key
                    break
            if key_dt is None:
                return None
            valor = exif.get(key_dt)
            if not valor:
                return None
            return datetime.strptime(str(valor), "%Y:%m:%d %H:%M:%S")
    except Exception:
        return None

def obtener_fecha_captura(ruta_archivo):
    dt = _leer_exif_datetime_original(ruta_archivo)
    if dt is None:
        try:
            mtime = os.path.getmtime(ruta_archivo)
            dt = datetime.fromtimestamp(mtime)
        except Exception:
            dt = datetime.now()
    return dt.strftime("%Y-%m-%d")

def ya_en_carpeta_de_fecha(ruta_archivo, carpeta_destino):
    """
    Retorna True si el archivo ya está dentro de /<YYYY-MM-DD>/<categoria>/... en la carpeta destino
    """
    # ruta relativa respecto del destino
    try:
        rel = os.path.relpath(ruta_archivo, carpeta_destino)
    except ValueError:
        # si no comparte base (distintos discos en Windows), asumimos que no
        return False
    partes = rel.split(os.sep)
    if len(partes) >= 2 and es_fecha_dir(partes[0]):
        return True
    return False

def recolectar_archivos_planos(directorio):
    """
    Recolecta archivos que están directamente dentro del directorio (primer nivel),
    ignorando subcarpetas con fecha si existieran.
    """
    archivos = []
    for nombre in os.listdir(directorio):
        ruta = os.path.join(directorio, nombre)
        if os.path.isfile(ruta):
            archivos.append(ruta)
    return archivos

def migrar_por_dia_en_categoria(carpeta_destino, origen_categoria, nombre_categoria, categoria_exts=None, es_raw=False):
    """
    Migra archivos desde una carpeta de origen hacia la estructura: /<YYYY-MM-DD>/<categoria>/
    - Solo procesa archivos que están en el PRIMER NIVEL de la carpeta origen.
    - Si ya están en /<YYYY-MM-DD>/<categoria>/ en el destino, no los toca.
    - Si es RAW, intenta mover sidecars junto con el RAW.
    """
    if not os.path.isdir(origen_categoria):
        return

    print(f"\n📂 Procesando categoría: {nombre_categoria}")

    # 1) Archivos sueltos en primer nivel de la categoría
    archivos = recolectar_archivos_planos(origen_categoria)
    
    # Filtrar archivos por extensión
    archivos_validos = []
    for ruta in archivos:
        ext = os.path.splitext(ruta)[1][1:].lower()
        if categoria_exts is not None and ext not in categoria_exts:
            continue
        if not ya_en_carpeta_de_fecha(ruta, carpeta_destino):
            archivos_validos.append(ruta)
    
    total = len(archivos_validos)
    if total == 0:
        print(f"   ℹ️  No hay archivos {nombre_categoria} para procesar")
        return
    
    print(f"   📊 Total de archivos {nombre_categoria}: {total}")

    for idx, ruta in enumerate(archivos_validos, start=1):
        nombre = os.path.basename(ruta)
        ext = os.path.splitext(nombre)[1][1:].lower()

        dia = obtener_fecha_captura(ruta)
        # Nueva estructura: /<fecha>/<categoria>/ en la carpeta destino
        destino_dir = os.path.join(carpeta_destino, dia, nombre_categoria)

        # Imprimir progreso
        print(f"PROGRESS:{idx}/{total}:{nombre_categoria}:{nombre}")
        
        # Mover archivo principal
        mover(ruta, destino_dir, nombre)

        # Si es RAW, mover sidecars (xmp, pp3) compañeros que aún estén en el primer nivel
        if es_raw:
            base = os.path.splitext(nombre)[0]
            for s_ext in SIDECAR_EXT:
                side_nombre = f"{base}.{s_ext}"
                side_ruta = os.path.join(origen_categoria, side_nombre)
                if os.path.exists(side_ruta) and os.path.isfile(side_ruta):
                    mover(side_ruta, destino_dir, side_nombre)

def migrar_otras_extensiones(carpeta_origen, carpeta_destino):
    """
    Para subcarpetas de extensiones (heic, png, txt, etc.) ya creadas en el origen.
    Reorganiza en /<YYYY-MM-DD>/<ext>/ los archivos que están sueltos en el primer nivel.
    """
    for nombre_dir in os.listdir(carpeta_origen):
        # saltar carpetas principales conocidas
        if nombre_dir.lower() in {"jpeg", "raw"}:
            continue
        ruta_dir = os.path.join(carpeta_origen, nombre_dir)
        if not os.path.isdir(ruta_dir):
            continue
        # si la carpeta ya es YYYY-MM-DD en la raíz, no es una extensión: saltar
        if es_fecha_dir(nombre_dir):
            continue

        # Dentro de /<ext>/
        migrar_por_dia_en_categoria(carpeta_destino, ruta_dir, nombre_dir.upper(), categoria_exts=None, es_raw=False)

def migrar():
    carpeta_origen, carpeta_destino = pedir_carpetas()
    if not carpeta_origen or not carpeta_destino:
        print("No seleccionaste las carpetas necesarias. Saliendo…")
        return

    print(f"\n📁 Carpeta origen: {carpeta_origen}")
    print(f"📁 Carpeta destino: {carpeta_destino}\n")

    # 1) JPEG
    jpeg_root = os.path.join(carpeta_origen, "jpeg")
    migrar_por_dia_en_categoria(carpeta_destino, jpeg_root, "JPEG", categoria_exts=JPEG_EXT, es_raw=False)

    # 2) RAW
    raw_root = os.path.join(carpeta_origen, "raw")
    migrar_por_dia_en_categoria(carpeta_destino, raw_root, "RAW", categoria_exts=RAW_EXT, es_raw=True)

    # 3) Otras extensiones (heic, png, txt, etc.)
    migrar_otras_extensiones(carpeta_origen, carpeta_destino)

    print("\n🎉 Migración a carpetas por día completada.")
    if DRY_RUN:
        print("⚠️ Nota: DRY_RUN estaba ACTIVADO (no se movió nada). Cambia DRY_RUN=False para ejecutar.")

if __name__ == "__main__":
    import sys
    if len(sys.argv) >= 3:
        # Modo CLI: usar argumentos
        carpeta_origen, carpeta_destino = pedir_carpetas_args(sys.argv)
        if not carpeta_origen or not carpeta_destino:
            print("Uso: python organizar_fotos_diarias.py <carpeta_origen> <carpeta_destino>")
            sys.exit(1)
        
        print(f"\n📁 Carpeta origen: {carpeta_origen}")
        print(f"📁 Carpeta destino: {carpeta_destino}\n")

        # Buscar primero si existen subcarpetas jpeg/raw
        jpeg_root = os.path.join(carpeta_origen, "jpeg")
        raw_root = os.path.join(carpeta_origen, "raw")
        
        tiene_subcarpetas = os.path.isdir(jpeg_root) or os.path.isdir(raw_root)
        
        if tiene_subcarpetas:
            # Modo original: procesar subcarpetas
            migrar_por_dia_en_categoria(carpeta_destino, jpeg_root, "JPEG", categoria_exts=JPEG_EXT, es_raw=False)
            migrar_por_dia_en_categoria(carpeta_destino, raw_root, "RAW", categoria_exts=RAW_EXT, es_raw=True)
        else:
            # Modo directo: procesar archivos de la carpeta origen directamente
            print("📌 Procesando archivos directamente de la carpeta origen (sin subcarpetas /jpeg /raw)")
            migrar_por_dia_en_categoria(carpeta_destino, carpeta_origen, "JPEG", categoria_exts=JPEG_EXT, es_raw=False)
            migrar_por_dia_en_categoria(carpeta_destino, carpeta_origen, "RAW", categoria_exts=RAW_EXT, es_raw=True)

        migrar_otras_extensiones(carpeta_origen, carpeta_destino)

        print("\n🎉 Migración a carpetas por día completada.")
        if DRY_RUN:
            print("⚠️ Nota: DRY_RUN estaba ACTIVADO (no se movió nada). Cambia DRY_RUN=False para ejecutar.")
    else:
        # Modo GUI: usar dialogs
        migrar()
