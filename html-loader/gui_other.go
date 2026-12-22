//go:build !windows

package main

import (
	"fmt"
	"os"
)

func runGUI(cfg Config) {
	if err := runQuick(cfg); err != nil {
		fmt.Fprintln(os.Stderr, "Error:", err)
		os.Exit(1)
	}
}
