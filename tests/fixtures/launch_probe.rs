// Test-owned executable: prove what ASAR is present when the App starts.
fn main() {
    let folder = std::env::current_exe().unwrap().parent().unwrap().to_owned();
    let archive = std::fs::read(folder.join("resources/app.asar")).unwrap();
    let marker = b"__antigravityKoreanUI";
    let patched = archive.windows(marker.len()).any(|part| part == marker);
    let log = folder.join("launch-proof.txt");
    let mut previous = std::fs::read_to_string(&log).unwrap_or_default();
    previous.push_str(if patched { "patched\n" } else { "original\n" });
    std::fs::write(log, previous).unwrap();
}
