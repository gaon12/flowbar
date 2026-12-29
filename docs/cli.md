# Measure a pipe

Install flowbar locally and run the binary with npx.

```sh
cat archive.tar | npx flowbar --label Copy --total 1048576 > copy.tar
```

The command copies standard input to standard output unchanged. Progress goes to
standard error. Omit --total to count bytes without a percentage. Use --quiet to
disable progress. A failed pipeline exits with a nonzero status. Use a shell that
preserves raw bytes for binary data.