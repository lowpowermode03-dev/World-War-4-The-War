CXX ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra

test: mud_test
	./mud_test

mud_test: main.cpp mud_physics.hpp
	$(CXX) $(CXXFLAGS) -o $@ main.cpp

clean:
	rm -f mud_test
.PHONY: test clean
