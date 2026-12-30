Option Explicit

Dim shell, fso, appDir, ps1, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1 = fso.BuildPath(appDir, "FxWidget.ps1")

command = "powershell.exe -NoProfile -File " & Chr(34) & ps1 & Chr(34)

shell.Run command, 0, False
