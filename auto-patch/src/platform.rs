use crate::{Failure, Result, fail};
use std::path::Path;

#[cfg(windows)]
mod windows {
    use super::*;
    use std::{ffi::OsStr, mem::size_of, os::windows::ffi::OsStrExt, ptr};
    use windows_sys::Win32::{
        Foundation::{
            CloseHandle, ERROR_ACCESS_DENIED, ERROR_FILE_NOT_FOUND, ERROR_NO_MORE_FILES,
            ERROR_SUCCESS, GetLastError, INVALID_HANDLE_VALUE,
        },
        Storage::FileSystem::{MOVEFILE_REPLACE_EXISTING, MOVEFILE_WRITE_THROUGH, MoveFileExW},
        System::{
            Diagnostics::ToolHelp::{
                CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW,
                TH32CS_SNAPPROCESS,
            },
            Registry::{
                HKEY_CURRENT_USER, KEY_QUERY_VALUE, KEY_SET_VALUE, REG_SZ, RegCloseKey,
                RegCreateKeyW, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW,
            },
            Threading::{
                CREATE_NO_WINDOW, CreateProcessW, OpenProcess, PROCESS_INFORMATION,
                PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW, STARTUPINFOW,
            },
        },
    };
    fn wide(text: impl AsRef<OsStr>) -> Vec<u16> {
        text.as_ref().encode_wide().chain(Some(0)).collect()
    }
    fn os_error(code: u32) -> Failure {
        fail("windows_error", format!("Windows error {code}"))
    }
    fn quoted(value: &OsStr) -> Vec<u16> {
        // Standard Windows argv quoting: double trailing backslashes before the
        // closing quote, and backslashes preceding literal quotes.
        let mut output = vec![b'"' as u16];
        let mut slashes = 0;
        for character in value.encode_wide() {
            if character == b'\\' as u16 {
                slashes += 1;
                continue;
            }
            output.extend(std::iter::repeat_n(
                b'\\' as u16,
                if character == b'"' as u16 {
                    slashes * 2 + 1
                } else {
                    slashes
                },
            ));
            slashes = 0;
            output.push(character);
        }
        output.extend(std::iter::repeat_n(b'\\' as u16, slashes * 2));
        output.push(b'"' as u16);
        output
    }
    pub fn spawn_detached(
        executable: &Path,
        args: &[std::ffi::OsString],
        cwd: &Path,
    ) -> Result<()> {
        let mut command = quoted(executable.as_os_str());
        for argument in args {
            command.push(b' ' as u16);
            command.extend(quoted(argument));
        }
        command.push(0);
        let mut startup: STARTUPINFOW = unsafe { std::mem::zeroed() };
        startup.cb = size_of::<STARTUPINFOW>() as u32;
        let mut process: PROCESS_INFORMATION = unsafe { std::mem::zeroed() };
        // Do not inherit the MCP/PowerShell client's pipe handles or locks. A
        // background worker must not keep a completed caller's stdout alive.
        let ok = unsafe {
            CreateProcessW(
                wide(executable).as_ptr(),
                command.as_mut_ptr(),
                ptr::null(),
                ptr::null(),
                0,
                CREATE_NO_WINDOW,
                ptr::null(),
                wide(cwd).as_ptr(),
                &startup,
                &mut process,
            )
        };
        if ok == 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        unsafe {
            CloseHandle(process.hThread);
            CloseHandle(process.hProcess);
        }
        Ok(())
    }
    pub fn replace(source: &Path, target: &Path) -> Result<()> {
        let success = unsafe {
            MoveFileExW(
                wide(source).as_ptr(),
                wide(target).as_ptr(),
                MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH,
            )
        };
        if success == 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        Ok(())
    }
    pub fn app_running(target: &Path) -> Result<bool> {
        let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) };
        if snapshot == INVALID_HANDLE_VALUE {
            return Err(std::io::Error::last_os_error().into());
        }
        let result = (|| {
            let mut entry: PROCESSENTRY32W = unsafe { std::mem::zeroed() };
            entry.dwSize = size_of::<PROCESSENTRY32W>() as u32;
            let mut has_entry = unsafe { Process32FirstW(snapshot, &mut entry) };
            if has_entry == 0 {
                return Err(std::io::Error::last_os_error().into());
            }
            let expected = target
                .to_string_lossy()
                .trim_start_matches(r"\\?\")
                .to_lowercase();
            while has_entry != 0 {
                let end = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                if String::from_utf16_lossy(&entry.szExeFile[..end])
                    .eq_ignore_ascii_case("Antigravity.exe")
                {
                    let process = unsafe {
                        OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, entry.th32ProcessID)
                    };
                    if process.is_null() {
                        let code = unsafe { GetLastError() };
                        if code == ERROR_ACCESS_DENIED {
                            return Err(fail(
                                "process_state_unknown",
                                "Cannot inspect an Antigravity process; no patch was applied",
                            ));
                        }
                    } else {
                        let mut buffer = vec![0u16; 32768];
                        let mut length = buffer.len() as u32;
                        let ok = unsafe {
                            QueryFullProcessImageNameW(process, 0, buffer.as_mut_ptr(), &mut length)
                        };
                        unsafe {
                            CloseHandle(process);
                        }
                        if ok == 0 {
                            return Err(fail(
                                "process_state_unknown",
                                "Cannot resolve an Antigravity process path",
                            ));
                        }
                        let actual = String::from_utf16_lossy(&buffer[..length as usize])
                            .trim_start_matches(r"\\?\")
                            .to_lowercase();
                        if actual == expected {
                            return Ok(true);
                        }
                    }
                }
                has_entry = unsafe { Process32NextW(snapshot, &mut entry) };
            }
            let code = unsafe { GetLastError() };
            if code != ERROR_NO_MORE_FILES {
                return Err(os_error(code));
            }
            Ok(false)
        })();
        unsafe {
            CloseHandle(snapshot);
        }
        result
    }
    const KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const NAME: &str = "AntigravityKoreanUI";
    pub fn startup_get() -> Result<Option<String>> {
        let mut key = ptr::null_mut();
        let code = unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                wide(KEY).as_ptr(),
                0,
                KEY_QUERY_VALUE,
                &mut key,
            )
        };
        if code == ERROR_FILE_NOT_FOUND {
            return Ok(None);
        }
        if code != ERROR_SUCCESS {
            return Err(os_error(code));
        }
        let result = (|| {
            let mut kind = 0;
            let mut size = 0;
            let code = unsafe {
                RegQueryValueExW(
                    key,
                    wide(NAME).as_ptr(),
                    ptr::null(),
                    &mut kind,
                    ptr::null_mut(),
                    &mut size,
                )
            };
            if code == ERROR_FILE_NOT_FOUND {
                return Ok(None);
            }
            if code != ERROR_SUCCESS {
                return Err(os_error(code));
            }
            if kind != REG_SZ || size > 65536 || size % 2 != 0 {
                return Err(fail(
                    "startup_conflict",
                    "Unexpected startup registry value type",
                ));
            }
            let mut buffer = vec![0u16; size as usize / 2];
            let code = unsafe {
                RegQueryValueExW(
                    key,
                    wide(NAME).as_ptr(),
                    ptr::null(),
                    &mut kind,
                    buffer.as_mut_ptr().cast(),
                    &mut size,
                )
            };
            if code != ERROR_SUCCESS {
                return Err(os_error(code));
            }
            while buffer.last() == Some(&0) {
                buffer.pop();
            }
            Ok(Some(String::from_utf16(&buffer).map_err(|_| {
                fail("startup_conflict", "Invalid startup value")
            })?))
        })();
        unsafe {
            RegCloseKey(key);
        }
        result
    }
    pub fn startup_set(value: Option<&str>) -> Result<()> {
        let mut key = ptr::null_mut();
        let code = if value.is_some() {
            unsafe { RegCreateKeyW(HKEY_CURRENT_USER, wide(KEY).as_ptr(), &mut key) }
        } else {
            unsafe {
                RegOpenKeyExW(
                    HKEY_CURRENT_USER,
                    wide(KEY).as_ptr(),
                    0,
                    KEY_SET_VALUE,
                    &mut key,
                )
            }
        };
        if code == ERROR_FILE_NOT_FOUND && value.is_none() {
            return Ok(());
        }
        if code != ERROR_SUCCESS {
            return Err(os_error(code));
        }
        let code = if let Some(value) = value {
            let value = wide(value);
            unsafe {
                RegSetValueExW(
                    key,
                    wide(NAME).as_ptr(),
                    0,
                    REG_SZ,
                    value.as_ptr().cast(),
                    (value.len() * 2) as u32,
                )
            }
        } else {
            unsafe { RegDeleteValueW(key, wide(NAME).as_ptr()) }
        };
        unsafe {
            RegCloseKey(key);
        }
        if code != ERROR_SUCCESS && code != ERROR_FILE_NOT_FOUND {
            return Err(os_error(code));
        }
        Ok(())
    }
}

#[cfg(windows)]
pub use windows::*;

#[cfg(not(windows))]
pub fn replace(source: &Path, target: &Path) -> Result<()> {
    Ok(std::fs::rename(source, target)?)
}
#[cfg(not(windows))]
pub fn app_running(_: &Path) -> Result<bool> {
    Err(fail(
        "unsupported_os",
        "Automatic application requires Windows",
    ))
}
#[cfg(not(windows))]
pub fn startup_get() -> Result<Option<String>> {
    Ok(None)
}
#[cfg(not(windows))]
pub fn startup_set(_: Option<&str>) -> Result<()> {
    Err(fail(
        "unsupported_os",
        "Startup registration requires Windows",
    ))
}

#[cfg(not(windows))]
pub fn spawn_detached(_: &Path, _: &[std::ffi::OsString], _: &Path) -> Result<()> {
    Err(fail(
        "unsupported_os",
        "Background monitoring requires Windows",
    ))
}
