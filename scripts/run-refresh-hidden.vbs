' Starts the refresh without opening a console window. Used by the scheduled task "resident-answers refresh".
Set sh = CreateObject("WScript.Shell")
sh.Run """C:\Program Files\Git\bin\bash.exe"" -lc ""cd /c/Users/robin/Desktop/demos/resident-answers && bash scripts/refresh-and-publish.sh""", 0, False
