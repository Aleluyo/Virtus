export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      borradores_sesion: {
        Row: {
          actualizado_en: string
          atleta_id: string
          contenido: Json
          creado_en: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          contenido: Json
          creado_en?: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          contenido?: Json
          creado_en?: string
        }
        Relationships: []
      }
      notas_coach: {
        Row: {
          actualizado_en: string
          atleta_id: string
          coach_id: string
          creado_en: string
          ejercicio: string | null
          id: string
          texto: string
          vinculo_id: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          coach_id: string
          creado_en?: string
          ejercicio?: string | null
          id?: string
          texto: string
          vinculo_id: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          coach_id?: string
          creado_en?: string
          ejercicio?: string | null
          id?: string
          texto?: string
          vinculo_id?: string
        }
        Relationships: []
      }
      avisos_vistos: {
        Row: {
          actualizado_en: string
          clave_evento: string
          coach_id: string
          creado_en: string
          id: string
        }
        Insert: {
          actualizado_en?: string
          clave_evento: string
          coach_id: string
          creado_en?: string
          id?: string
        }
        Update: {
          actualizado_en?: string
          clave_evento?: string
          coach_id?: string
          creado_en?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_vistos_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "perfiles_coach"
            referencedColumns: ["id"]
          },
        ]
      }
      carreras: {
        Row: {
          actualizado_en: string
          atleta_id: string
          calorias: number | null
          calorias_auto: boolean
          creado_en: string
          distancia_km: number
          duracion_seg: number
          fecha: string
          id: string
          notas: string | null
          pulso_medio: number | null
          ritmo_seg_km: number | null
          sensaciones: number | null
          tipo: Database["public"]["Enums"]["tipo_carrera"]
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          calorias?: number | null
          calorias_auto?: boolean
          creado_en?: string
          distancia_km: number
          duracion_seg: number
          fecha?: string
          id?: string
          notas?: string | null
          pulso_medio?: number | null
          ritmo_seg_km?: number | null
          sensaciones?: number | null
          tipo: Database["public"]["Enums"]["tipo_carrera"]
          titulo?: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          calorias?: number | null
          calorias_auto?: boolean
          creado_en?: string
          distancia_km?: number
          duracion_seg?: number
          fecha?: string
          id?: string
          notas?: string | null
          pulso_medio?: number | null
          ritmo_seg_km?: number | null
          sensaciones?: number | null
          tipo?: Database["public"]["Enums"]["tipo_carrera"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "carreras_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      carreras_programadas: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          distancia_km: number | null
          fecha: string
          id: string
          notas: string | null
          tipo: Database["public"]["Enums"]["tipo_carrera"]
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          distancia_km?: number | null
          fecha: string
          id?: string
          notas?: string | null
          tipo: Database["public"]["Enums"]["tipo_carrera"]
          titulo?: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          distancia_km?: number | null
          fecha?: string
          id?: string
          notas?: string | null
          tipo?: Database["public"]["Enums"]["tipo_carrera"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "carreras_programadas_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      ejercicios: {
        Row: {
          actualizado_en: string
          creado_en: string
          grupo_muscular: string | null
          id: string
          musculo_principal: string | null
          nombre: string
          propietario_id: string | null
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          grupo_muscular?: string | null
          id?: string
          musculo_principal?: string | null
          nombre: string
          propietario_id?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          grupo_muscular?: string | null
          id?: string
          musculo_principal?: string | null
          nombre?: string
          propietario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ejercicios_propietario_id_fkey"
            columns: ["propietario_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      escaneos: {
        Row: {
          actualizado_en: string
          atleta_id: string
          confianza: number | null
          creado_en: string
          foto_ruta: string
          id: string
          maquina_detectada_id: string | null
          maquina_final_id: string | null
          resolucion: Database["public"]["Enums"]["resolucion_escaneo"]
          resultado_ia: Json | null
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          confianza?: number | null
          creado_en?: string
          foto_ruta: string
          id?: string
          maquina_detectada_id?: string | null
          maquina_final_id?: string | null
          resolucion?: Database["public"]["Enums"]["resolucion_escaneo"]
          resultado_ia?: Json | null
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          confianza?: number | null
          creado_en?: string
          foto_ruta?: string
          id?: string
          maquina_detectada_id?: string | null
          maquina_final_id?: string | null
          resolucion?: Database["public"]["Enums"]["resolucion_escaneo"]
          resultado_ia?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "escaneos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escaneos_maquina_detectada_id_fkey"
            columns: ["maquina_detectada_id"]
            isOneToOne: false
            referencedRelation: "maquinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escaneos_maquina_final_id_fkey"
            columns: ["maquina_final_id"]
            isOneToOne: false
            referencedRelation: "maquinas"
            referencedColumns: ["id"]
          },
        ]
      }
      estaciones_hyrox: {
        Row: {
          actualizado_en: string
          creado_en: string
          critica: boolean
          detalle: string
          id: string
          nombre: string
          numero: number
          unidad: Database["public"]["Enums"]["unidad_estacion"]
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          critica?: boolean
          detalle: string
          id?: string
          nombre: string
          numero: number
          unidad: Database["public"]["Enums"]["unidad_estacion"]
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          critica?: boolean
          detalle?: string
          id?: string
          nombre?: string
          numero?: number
          unidad?: Database["public"]["Enums"]["unidad_estacion"]
        }
        Relationships: []
      }
      fotos_progreso: {
        Row: {
          actualizado_en: string
          angulo: Database["public"]["Enums"]["angulo_foto"]
          atleta_id: string
          creado_en: string
          fecha: string
          foto_ruta: string
          id: string
          nota: string | null
        }
        Insert: {
          actualizado_en?: string
          angulo: Database["public"]["Enums"]["angulo_foto"]
          atleta_id: string
          creado_en?: string
          fecha?: string
          foto_ruta: string
          id?: string
          nota?: string | null
        }
        Update: {
          actualizado_en?: string
          angulo?: Database["public"]["Enums"]["angulo_foto"]
          atleta_id?: string
          creado_en?: string
          fecha?: string
          foto_ruta?: string
          id?: string
          nota?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fotos_progreso_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinas: {
        Row: {
          actualizado_en: string
          creado_en: string
          errores: string[]
          grupo: string
          id: string
          musculos: string[]
          nombre: string
          pasos: string[]
          seguridad: string[]
          uso: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          errores?: string[]
          grupo: string
          id?: string
          musculos?: string[]
          nombre: string
          pasos?: string[]
          seguridad?: string[]
          uso: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          errores?: string[]
          grupo?: string
          id?: string
          musculos?: string[]
          nombre?: string
          pasos?: string[]
          seguridad?: string[]
          uso?: string
        }
        Relationships: []
      }
      maquinas_ejercicios: {
        Row: {
          actualizado_en: string
          creado_en: string
          ejercicio_id: string
          id: string
          maquina_id: string
          orden: number
          reps_sugeridas: string
          series_sugeridas: number
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          ejercicio_id: string
          id?: string
          maquina_id: string
          orden: number
          reps_sugeridas: string
          series_sugeridas: number
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          ejercicio_id?: string
          id?: string
          maquina_id?: string
          orden?: number
          reps_sugeridas?: string
          series_sugeridas?: number
        }
        Relationships: [
          {
            foreignKeyName: "maquinas_ejercicios_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinas_ejercicios_maquina_id_fkey"
            columns: ["maquina_id"]
            isOneToOne: false
            referencedRelation: "maquinas"
            referencedColumns: ["id"]
          },
        ]
      }
      mensajes: {
        Row: {
          actualizado_en: string
          autor_id: string
          creado_en: string
          id: string
          leido_en: string | null
          texto: string
          vinculo_id: string
        }
        Insert: {
          actualizado_en?: string
          autor_id: string
          creado_en?: string
          id?: string
          leido_en?: string | null
          texto: string
          vinculo_id: string
        }
        Update: {
          actualizado_en?: string
          autor_id?: string
          creado_en?: string
          id?: string
          leido_en?: string | null
          texto?: string
          vinculo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_vinculo_id_fkey"
            columns: ["vinculo_id"]
            isOneToOne: false
            referencedRelation: "vinculos"
            referencedColumns: ["id"]
          },
        ]
      }
      bloques_hyrox: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          fecha: string
          id: string
          pulso_medio: number | null
          sensaciones: number | null
          tiempo_seg: number
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          fecha?: string
          id?: string
          pulso_medio?: number | null
          sensaciones?: number | null
          tiempo_seg: number
          titulo: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          fecha?: string
          id?: string
          pulso_medio?: number | null
          sensaciones?: number | null
          tiempo_seg?: number
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloques_hyrox_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_hyrox: {
        Row: {
          actualizado_en: string
          atleta_id: string
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en: string
          objetivo_seg: number
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en?: string
          objetivo_seg: number
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          categoria?: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en?: string
          objetivo_seg?: number
        }
        Relationships: [
          {
            foreignKeyName: "metas_hyrox_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_running: {
        Row: {
          actualizado_en: string
          atleta_id: string
          clase: Database["public"]["Enums"]["clase_meta"]
          creado_en: string
          distancia_km: number | null
          id: string
          objetivo: number
          periodo: Database["public"]["Enums"]["periodo_meta"] | null
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          clase: Database["public"]["Enums"]["clase_meta"]
          creado_en?: string
          distancia_km?: number | null
          id?: string
          objetivo: number
          periodo?: Database["public"]["Enums"]["periodo_meta"] | null
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          clase?: Database["public"]["Enums"]["clase_meta"]
          creado_en?: string
          distancia_km?: number | null
          id?: string
          objetivo?: number
          periodo?: Database["public"]["Enums"]["periodo_meta"] | null
        }
        Relationships: [
          {
            foreignKeyName: "metas_running_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles: {
        Row: {
          actualizado_en: string
          avatar_ruta: string | null
          codigo_vinculo: string
          creado_en: string
          id: string
          nombre: string
          onboarding_completado: boolean
          rol: Database["public"]["Enums"]["rol_usuario"] | null
          unidades: Database["public"]["Enums"]["sistema_unidades"]
        }
        Insert: {
          actualizado_en?: string
          avatar_ruta?: string | null
          codigo_vinculo?: string
          creado_en?: string
          id: string
          nombre?: string
          onboarding_completado?: boolean
          rol?: Database["public"]["Enums"]["rol_usuario"] | null
          unidades?: Database["public"]["Enums"]["sistema_unidades"]
        }
        Update: {
          actualizado_en?: string
          avatar_ruta?: string | null
          codigo_vinculo?: string
          creado_en?: string
          id?: string
          nombre?: string
          onboarding_completado?: boolean
          rol?: Database["public"]["Enums"]["rol_usuario"] | null
          unidades?: Database["public"]["Enums"]["sistema_unidades"]
        }
        Relationships: []
      }
      perfiles_atleta: {
        Row: {
          actualizado_en: string
          creado_en: string
          estatura_cm: number | null
          id: string
          nivel: Database["public"]["Enums"]["nivel"] | null
          objetivo: Database["public"]["Enums"]["objetivo"] | null
          rutina_activa_id: string | null
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          estatura_cm?: number | null
          id: string
          nivel?: Database["public"]["Enums"]["nivel"] | null
          objetivo?: Database["public"]["Enums"]["objetivo"] | null
          rutina_activa_id?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          estatura_cm?: number | null
          id?: string
          nivel?: Database["public"]["Enums"]["nivel"] | null
          objetivo?: Database["public"]["Enums"]["objetivo"] | null
          rutina_activa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_atleta_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfiles_atleta_rutina_activa_id_fkey"
            columns: ["rutina_activa_id"]
            isOneToOne: false
            referencedRelation: "rutinas"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles_coach: {
        Row: {
          actualizado_en: string
          creado_en: string
          dias_inactividad: number
          especialidad: Database["public"]["Enums"]["especialidad"] | null
          id: string
          notif_alertas: boolean
          notif_entrenos: boolean
          notif_fotos: boolean
          notif_videos: boolean
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          dias_inactividad?: number
          especialidad?: Database["public"]["Enums"]["especialidad"] | null
          id: string
          notif_alertas?: boolean
          notif_entrenos?: boolean
          notif_fotos?: boolean
          notif_videos?: boolean
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          dias_inactividad?: number
          especialidad?: Database["public"]["Enums"]["especialidad"] | null
          id?: string
          notif_alertas?: boolean
          notif_entrenos?: boolean
          notif_fotos?: boolean
          notif_videos?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_coach_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles_disciplinas: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          disciplina: Database["public"]["Enums"]["disciplina"]
          es_principal: boolean
          id: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          disciplina: Database["public"]["Enums"]["disciplina"]
          es_principal?: boolean
          id?: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          disciplina?: Database["public"]["Enums"]["disciplina"]
          es_principal?: boolean
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_disciplinas_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      registros_peso: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          fecha: string
          id: string
          peso_kg: number
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          fecha?: string
          id?: string
          peso_kg: number
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          fecha?: string
          id?: string
          peso_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "registros_peso_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      revisiones: {
        Row: {
          actualizado_en: string
          atleta_id: string
          calificacion: number | null
          carrera_id: string | null
          coach_id: string | null
          creado_en: string
          ejercicio_id: string | null
          escenario: string
          estado: Database["public"]["Enums"]["estado_revision"]
          id: string
          nota: string | null
          peso_kg: number | null
          reps: number | null
          retroalimentacion: string | null
          revisada_en: string | null
          sesion_id: string | null
          video_ruta: string
          vista_por_atleta: boolean
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          calificacion?: number | null
          carrera_id?: string | null
          coach_id?: string | null
          creado_en?: string
          ejercicio_id?: string | null
          escenario?: string
          estado?: Database["public"]["Enums"]["estado_revision"]
          id?: string
          nota?: string | null
          peso_kg?: number | null
          reps?: number | null
          retroalimentacion?: string | null
          revisada_en?: string | null
          sesion_id?: string | null
          video_ruta: string
          vista_por_atleta?: boolean
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          calificacion?: number | null
          carrera_id?: string | null
          coach_id?: string | null
          creado_en?: string
          ejercicio_id?: string | null
          escenario?: string
          estado?: Database["public"]["Enums"]["estado_revision"]
          id?: string
          nota?: string | null
          peso_kg?: number | null
          reps?: number | null
          retroalimentacion?: string | null
          revisada_en?: string | null
          sesion_id?: string | null
          video_ruta?: string
          vista_por_atleta?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "revisiones_carrera_id_fkey"
            columns: ["carrera_id"]
            isOneToOne: false
            referencedRelation: "carreras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "perfiles_coach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_sesion_id_fkey"
            columns: ["sesion_id"]
            isOneToOne: false
            referencedRelation: "sesiones"
            referencedColumns: ["id"]
          },
        ]
      }
      revisiones_comentarios: {
        Row: {
          actualizado_en: string
          autor_id: string
          creado_en: string
          id: string
          revision_id: string
          segundo: number
          texto: string
        }
        Insert: {
          actualizado_en?: string
          autor_id: string
          creado_en?: string
          id?: string
          revision_id: string
          segundo: number
          texto: string
        }
        Update: {
          actualizado_en?: string
          autor_id?: string
          creado_en?: string
          id?: string
          revision_id?: string
          segundo?: number
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "revisiones_comentarios_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles_coach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_comentarios_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "revisiones"
            referencedColumns: ["id"]
          },
        ]
      }
      rutinas: {
        Row: {
          actualizado_en: string
          creado_en: string
          descripcion: string | null
          disciplina: Database["public"]["Enums"]["disciplina"] | null
          id: string
          nivel: Database["public"]["Enums"]["nivel"] | null
          nombre: string
          plantilla_origen_id: string | null
          propietario_id: string | null
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          descripcion?: string | null
          disciplina?: Database["public"]["Enums"]["disciplina"] | null
          id?: string
          nivel?: Database["public"]["Enums"]["nivel"] | null
          nombre: string
          plantilla_origen_id?: string | null
          propietario_id?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          descripcion?: string | null
          disciplina?: Database["public"]["Enums"]["disciplina"] | null
          id?: string
          nivel?: Database["public"]["Enums"]["nivel"] | null
          nombre?: string
          plantilla_origen_id?: string | null
          propietario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rutinas_plantilla_origen_id_fkey"
            columns: ["plantilla_origen_id"]
            isOneToOne: false
            referencedRelation: "rutinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rutinas_propietario_id_fkey"
            columns: ["propietario_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      rutinas_dias: {
        Row: {
          actualizado_en: string
          creado_en: string
          detalle: string
          id: string
          orden: number
          propietario_id: string | null
          rutina_id: string
          tipo_dia: Database["public"]["Enums"]["tipo_dia"]
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          detalle?: string
          id?: string
          orden: number
          propietario_id?: string | null
          rutina_id: string
          tipo_dia: Database["public"]["Enums"]["tipo_dia"]
          titulo: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          detalle?: string
          id?: string
          orden?: number
          propietario_id?: string | null
          rutina_id?: string
          tipo_dia?: Database["public"]["Enums"]["tipo_dia"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "rutinas_dias_rutina_id_fkey"
            columns: ["rutina_id"]
            isOneToOne: false
            referencedRelation: "rutinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rutinas_dias_rutina_id_propietario_id_fkey"
            columns: ["rutina_id", "propietario_id"]
            isOneToOne: false
            referencedRelation: "rutinas"
            referencedColumns: ["id", "propietario_id"]
          },
        ]
      }
      rutinas_ejercicios: {
        Row: {
          actualizado_en: string
          creado_en: string
          dia_id: string
          ejercicio_id: string
          id: string
          orden: number
          peso_objetivo_kg: number | null
          propietario_id: string | null
          reps_objetivo: number
          reps_objetivo_max: number | null
          series_objetivo: number
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          dia_id: string
          ejercicio_id: string
          id?: string
          orden: number
          peso_objetivo_kg?: number | null
          propietario_id?: string | null
          reps_objetivo: number
          reps_objetivo_max?: number | null
          series_objetivo: number
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          dia_id?: string
          ejercicio_id?: string
          id?: string
          orden?: number
          peso_objetivo_kg?: number | null
          propietario_id?: string | null
          reps_objetivo?: number
          reps_objetivo_max?: number | null
          series_objetivo?: number
        }
        Relationships: [
          {
            foreignKeyName: "rutinas_ejercicios_dia_id_fkey"
            columns: ["dia_id"]
            isOneToOne: false
            referencedRelation: "rutinas_dias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rutinas_ejercicios_dia_id_propietario_id_fkey"
            columns: ["dia_id", "propietario_id"]
            isOneToOne: false
            referencedRelation: "rutinas_dias"
            referencedColumns: ["id", "propietario_id"]
          },
          {
            foreignKeyName: "rutinas_ejercicios_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
        ]
      }
      series: {
        Row: {
          actualizado_en: string
          atleta_id: string
          completada: boolean
          creado_en: string
          id: string
          numero: number
          peso_asignado_kg: number | null
          peso_kg: number | null
          reps: number | null
          rpe: number | null
          sesion_ejercicio_id: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          completada?: boolean
          creado_en?: string
          id?: string
          numero: number
          peso_asignado_kg?: number | null
          peso_kg?: number | null
          reps?: number | null
          rpe?: number | null
          sesion_ejercicio_id: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          completada?: boolean
          creado_en?: string
          id?: string
          numero?: number
          peso_asignado_kg?: number | null
          peso_kg?: number | null
          reps?: number | null
          rpe?: number | null
          sesion_ejercicio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_sesion_ejercicio_id_atleta_id_fkey"
            columns: ["sesion_ejercicio_id", "atleta_id"]
            isOneToOne: false
            referencedRelation: "sesiones_ejercicios"
            referencedColumns: ["id", "atleta_id"]
          },
        ]
      }
      sesiones: {
        Row: {
          actualizado_en: string
          atleta_id: string
          completada_en: string | null
          creado_en: string
          duracion_min: number | null
          estado: Database["public"]["Enums"]["estado_sesion"]
          fecha: string
          id: string
          molestia: number | null
          notas: string | null
          pump: number | null
          rpe: number | null
          rutina_dia_id: string | null
          sensaciones: number | null
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          completada_en?: string | null
          creado_en?: string
          duracion_min?: number | null
          estado?: Database["public"]["Enums"]["estado_sesion"]
          fecha?: string
          id?: string
          molestia?: number | null
          notas?: string | null
          pump?: number | null
          rpe?: number | null
          rutina_dia_id?: string | null
          sensaciones?: number | null
          titulo?: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          completada_en?: string | null
          creado_en?: string
          duracion_min?: number | null
          estado?: Database["public"]["Enums"]["estado_sesion"]
          fecha?: string
          id?: string
          molestia?: number | null
          notas?: string | null
          pump?: number | null
          rpe?: number | null
          rutina_dia_id?: string | null
          sensaciones?: number | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_rutina_dia_id_fkey"
            columns: ["rutina_dia_id"]
            isOneToOne: false
            referencedRelation: "rutinas_dias"
            referencedColumns: ["id"]
          },
        ]
      }
      sesiones_ejercicios: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          ejercicio_id: string
          escaneo_id: string | null
          id: string
          nota: string | null
          orden: number
          reps_objetivo: string | null
          sesion_id: string
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          ejercicio_id: string
          escaneo_id?: string | null
          id?: string
          nota?: string | null
          orden: number
          reps_objetivo?: string | null
          sesion_id: string
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          ejercicio_id?: string
          escaneo_id?: string | null
          id?: string
          nota?: string | null
          orden?: number
          reps_objetivo?: string | null
          sesion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_ejercicios_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_ejercicios_escaneo_id_fkey"
            columns: ["escaneo_id"]
            isOneToOne: false
            referencedRelation: "escaneos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_ejercicios_sesion_id_atleta_id_fkey"
            columns: ["sesion_id", "atleta_id"]
            isOneToOne: false
            referencedRelation: "sesiones"
            referencedColumns: ["id", "atleta_id"]
          },
        ]
      }
      simulacros: {
        Row: {
          actualizado_en: string
          atleta_id: string
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en: string
          fecha: string
          id: string
          notas: string | null
          rama: Database["public"]["Enums"]["rama_hyrox"]
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en?: string
          fecha?: string
          id?: string
          notas?: string | null
          rama?: Database["public"]["Enums"]["rama_hyrox"]
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          categoria?: Database["public"]["Enums"]["categoria_hyrox"]
          creado_en?: string
          fecha?: string
          id?: string
          notas?: string | null
          rama?: Database["public"]["Enums"]["rama_hyrox"]
        }
        Relationships: [
          {
            foreignKeyName: "simulacros_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      simulacros_tramos: {
        Row: {
          actualizado_en: string
          atleta_id: string
          creado_en: string
          estacion_id: string | null
          id: string
          orden: number
          simulacro_id: string
          tiempo_seg: number
          tipo_tramo: Database["public"]["Enums"]["tipo_tramo"]
        }
        Insert: {
          actualizado_en?: string
          atleta_id: string
          creado_en?: string
          estacion_id?: string | null
          id?: string
          orden: number
          simulacro_id: string
          tiempo_seg: number
          tipo_tramo: Database["public"]["Enums"]["tipo_tramo"]
        }
        Update: {
          actualizado_en?: string
          atleta_id?: string
          creado_en?: string
          estacion_id?: string | null
          id?: string
          orden?: number
          simulacro_id?: string
          tiempo_seg?: number
          tipo_tramo?: Database["public"]["Enums"]["tipo_tramo"]
        }
        Relationships: [
          {
            foreignKeyName: "simulacros_tramos_estacion_id_fkey"
            columns: ["estacion_id"]
            isOneToOne: false
            referencedRelation: "estaciones_hyrox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "simulacros_tramos_simulacro_id_atleta_id_fkey"
            columns: ["simulacro_id", "atleta_id"]
            isOneToOne: false
            referencedRelation: "simulacros"
            referencedColumns: ["id", "atleta_id"]
          },
          {
            foreignKeyName: "simulacros_tramos_simulacro_id_atleta_id_fkey"
            columns: ["simulacro_id", "atleta_id"]
            isOneToOne: false
            referencedRelation: "simulacros_resumen"
            referencedColumns: ["id", "atleta_id"]
          },
        ]
      }
      vinculos: {
        Row: {
          aceptado_en: string | null
          actualizado_en: string
          atleta_id: string
          coach_id: string
          creado_en: string
          estado: Database["public"]["Enums"]["estado_vinculo"]
          finalizado_en: string | null
          id: string
          iniciado_por: string
        }
        Insert: {
          aceptado_en?: string | null
          actualizado_en?: string
          atleta_id: string
          coach_id: string
          creado_en?: string
          estado?: Database["public"]["Enums"]["estado_vinculo"]
          finalizado_en?: string | null
          id?: string
          iniciado_por: string
        }
        Update: {
          aceptado_en?: string | null
          actualizado_en?: string
          atleta_id?: string
          coach_id?: string
          creado_en?: string
          estado?: Database["public"]["Enums"]["estado_vinculo"]
          finalizado_en?: string | null
          id?: string
          iniciado_por?: string
        }
        Relationships: [
          {
            foreignKeyName: "vinculos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vinculos_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "perfiles_coach"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      historial_actividades: {
        Row: {
          atleta_id: string | null
          distancia_km: number | null
          duracion_seg: number | null
          fecha: string | null
          id: string | null
          notas: string | null
          sensaciones: number | null
          tipo: string | null
          titulo: string | null
        }
        Relationships: []
      }
      records_personales: {
        Row: {
          atleta_id: string | null
          ejercicio_id: string | null
          fecha: string | null
          nombre: string | null
          previo: number | null
          valor: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_ejercicios_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
        ]
      }
      simulacros_resumen: {
        Row: {
          atleta_id: string | null
          carrera_seg: number | null
          categoria: Database["public"]["Enums"]["categoria_hyrox"] | null
          estaciones_seg: number | null
          fecha: string | null
          id: string | null
          notas: string | null
          roxzone_seg: number | null
          total_seg: number | null
        }
        Relationships: [
          {
            foreignKeyName: "simulacros_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "perfiles_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      ultimos_ejercicios: {
        Row: {
          atleta_id: string | null
          ejercicio_id: string | null
          fecha: string | null
          peso_kg: number | null
          reps: number | null
          series: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_ejercicios_ejercicio_id_fkey"
            columns: ["ejercicio_id"]
            isOneToOne: false
            referencedRelation: "ejercicios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      eliminar_mi_cuenta: {
        Args: never
        Returns: undefined
      }
      actualizar_simulacro: {
        Args: {
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          fecha: string
          id: string
          notas: string
          rama?: Database["public"]["Enums"]["rama_hyrox"]
          splits_carrera: number[]
          tiempos_estaciones: number[]
          tiempos_roxzone: number[]
        }
        Returns: string
      }
      crear_simulacro: {
        Args: {
          categoria: Database["public"]["Enums"]["categoria_hyrox"]
          fecha: string
          id: string
          notas: string
          rama?: Database["public"]["Enums"]["rama_hyrox"]
          splits_carrera: number[]
          tiempos_estaciones: number[]
          tiempos_roxzone: number[]
        }
        Returns: string
      }
      solicitar_vinculo: { Args: { codigo: string }; Returns: string }
    }
    Enums: {
      angulo_foto: "frontal" | "perfil_izquierdo" | "perfil_derecho" | "espalda"
      categoria_hyrox: "open" | "pro" | "doubles" | "relay"
      clase_meta: "km" | "carreras" | "tiempo"
      disciplina: "hipertrofia" | "running" | "hyrox"
      especialidad: "fuerza" | "running" | "hyrox"
      estado_revision: "pendiente" | "revisada"
      estado_sesion: "borrador" | "completada"
      estado_vinculo: "pendiente" | "activa" | "rechazada" | "finalizada"
      nivel: "principiante" | "intermedio" | "avanzado"
      objetivo: "volumen" | "definicion" | "resistencia"
      periodo_meta: "semana" | "mes"
      rama_hyrox: "hombres" | "mujeres"
      resolucion_escaneo: "pendiente" | "confirmada" | "manual" | "descartada"
      rol_usuario: "atleta" | "coach"
      sistema_unidades: "metrico" | "imperial"
      tipo_carrera:
        | "rodaje"
        | "series"
        | "tempo"
        | "tirada_larga"
        | "competencia"
        | "libre"
      tipo_dia: "fuerza" | "running" | "hyrox" | "descanso"
      tipo_tramo: "carrera" | "estacion" | "roxzone"
      unidad_estacion: "erg" | "sled" | "body" | "carry"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      angulo_foto: ["frontal", "perfil_izquierdo", "perfil_derecho", "espalda"],
      categoria_hyrox: ["open", "pro", "doubles", "relay"],
      clase_meta: ["km", "carreras", "tiempo"],
      disciplina: ["hipertrofia", "running", "hyrox"],
      especialidad: ["fuerza", "running", "hyrox"],
      estado_revision: ["pendiente", "revisada"],
      estado_sesion: ["borrador", "completada"],
      estado_vinculo: ["pendiente", "activa", "rechazada", "finalizada"],
      nivel: ["principiante", "intermedio", "avanzado"],
      objetivo: ["volumen", "definicion", "resistencia"],
      periodo_meta: ["semana", "mes"],
      rama_hyrox: ["hombres", "mujeres"],
      resolucion_escaneo: ["pendiente", "confirmada", "manual", "descartada"],
      rol_usuario: ["atleta", "coach"],
      sistema_unidades: ["metrico", "imperial"],
      tipo_carrera: [
        "rodaje",
        "series",
        "tempo",
        "tirada_larga",
        "competencia",
        "libre",
      ],
      tipo_dia: ["fuerza", "running", "hyrox", "descanso"],
      tipo_tramo: ["carrera", "estacion", "roxzone"],
      unidad_estacion: ["erg", "sled", "body", "carry"],
    },
  },
} as const
