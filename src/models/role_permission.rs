use laravel::model::{create, model, update};
use laravel::time::Timestamp;

#[derive(Clone, Copy, serde::Serialize)]
pub struct PermissionDefinition {
    pub key: &'static str,
    pub label: &'static str,
    pub description: &'static str,
}

pub const PERMISSIONS: [PermissionDefinition; 11] = [
    PermissionDefinition {
        key: "view_assets",
        label: "Lihat data aset",
        description: "Melihat daftar dan detail aset.",
    },
    PermissionDefinition {
        key: "manage_assets",
        label: "Kelola data aset",
        description: "Menambah, mengubah, menghapus aset, serta mengatur status dan QR.",
    },
    PermissionDefinition {
        key: "view_borrowings",
        label: "Lihat peminjaman",
        description: "Melihat riwayat peminjaman, permintaan, dan jadwal.",
    },
    PermissionDefinition {
        key: "create_borrowings",
        label: "Ajukan peminjaman",
        description: "Membuat pengajuan peminjaman aset.",
    },
    PermissionDefinition {
        key: "create_requests",
        label: "Permintaan baru",
        description: "Mengajukan permintaan aset baru.",
    },
    PermissionDefinition {
        key: "manage_borrowings",
        label: "Kelola peminjaman",
        description: "Menyetujui, menolak, dan menandai pengembalian aset.",
    },
    PermissionDefinition {
        key: "manage_categories",
        label: "Kelola kategori",
        description: "Mengelola master kategori aset.",
    },
    PermissionDefinition {
        key: "view_reports",
        label: "Lihat laporan",
        description: "Mengakses ringkasan dan laporan aset.",
    },
    PermissionDefinition {
        key: "manage_users",
        label: "Kelola pengguna",
        description: "Membuat, mengubah, menghapus akun, dan mengatur hak akses.",
    },
    PermissionDefinition {
        key: "view_activity_logs",
        label: "Lihat log aktivitas",
        description: "Melihat riwayat aktivitas pengguna.",
    },
    PermissionDefinition {
        key: "manage_settings",
        label: "Kelola pengaturan",
        description: "Mengakses pengaturan aplikasi.",
    },
];

pub fn default_permissions(role: &str) -> Vec<&'static str> {
    match role {
        "super_admin" => PERMISSIONS.iter().map(|permission| permission.key).collect(),
        "admin" => vec![
            "view_assets",
            "manage_assets",
            "view_borrowings",
            "create_borrowings",
            "create_requests",
            "manage_borrowings",
            "manage_categories",
            "view_reports",
            "manage_users",
            "view_activity_logs",
        ],
        _ => vec!["view_assets", "view_borrowings", "create_borrowings", "create_requests"],
    }
}

pub fn is_known(key: &str) -> bool {
    PERMISSIONS.iter().any(|permission| permission.key == key)
}

#[model]
pub struct RolePermission {
    pub id: u64,
    pub role: String,
    pub permissions: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl RolePermission {
    pub fn keys(&self) -> Vec<String> {
        self.permissions
            .split(',')
            .filter(|key| !key.is_empty())
            .map(str::to_owned)
            .collect()
    }

    pub async fn for_role(role: &str) -> laravel::Result<Vec<String>> {
        match Self::query().filter(Self::role.eq(role)).first().await? {
            Some(record) => Ok(record.keys()),
            None => Ok(default_permissions(role).into_iter().map(str::to_owned).collect()),
        }
    }

    pub async fn save(role: &str, permissions: &[String]) -> laravel::Result<()> {
        let permissions = permissions.join(",");
        match Self::query().filter(Self::role.eq(role)).first().await? {
            Some(mut record) => update!(record { permissions }).await?,
            None => {
                create!(RolePermission {
                    role: role.to_string(),
                    permissions,
                })
                .await?;
            }
        }
        Ok(())
    }
}
