use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_window_state::Builder::default().build())
    .setup(|app| {
      // JS 側 plugin-fs の `mkdir('.', { baseDir: AppData, recursive: true })`
      // は capability スコープ($APPDATA パターン)で reject されることが
      // 確認されたため(failed to open file ... = parent dir 未作成)、
      // 起動時に Rust 側で AppData ディレクトリを確実に作る。
      let dir = app.path().app_data_dir()?;
      std::fs::create_dir_all(&dir)?;

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
